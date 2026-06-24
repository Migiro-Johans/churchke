import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AutomationTrigger, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../common/prisma.service';
import { AutomationEngineService } from '../workflows/automation-engine.service';
import { CreateFormDto, FormFieldDto, SubmitFormDto, UpdateFormDto } from './dto';

// Member columns a PROFILE form field is allowed to write.
const PROFILE_WRITABLE = new Set(['fullName', 'phone', 'email', 'occupation', 'address']);

@Injectable()
export class FormsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: AutomationEngineService
  ) {}

  // ---------------- Authoring (staff) ----------------

  async list(tenantId: string) {
    const forms = await this.prisma.form.findMany({
      where: { tenantId },
      include: { _count: { select: { fields: true, submissions: true } } },
      orderBy: [{ active: 'desc' }, { name: 'asc' }]
    });
    return forms.map((f) => ({
      id: f.id,
      name: f.name,
      slug: f.slug,
      isPublic: f.isPublic,
      active: f.active,
      fieldCount: f._count.fields,
      submissionCount: f._count.submissions
    }));
  }

  async get(tenantId: string, id: string) {
    const form = await this.prisma.form.findFirst({
      where: { id, tenantId },
      include: { fields: { orderBy: { order: 'asc' } } }
    });
    if (!form) throw new NotFoundException('Form not found');
    return form;
  }

  async create(tenantId: string, input: CreateFormDto) {
    const clash = await this.prisma.form.findFirst({
      where: { tenantId, slug: input.slug },
      select: { id: true }
    });
    if (clash) throw new BadRequestException('A form with this slug already exists');

    return this.prisma.form.create({
      data: {
        tenantId,
        name: input.name,
        slug: input.slug,
        description: input.description,
        orgUnitId: input.orgUnitId,
        isPublic: input.isPublic ?? true,
        fields: input.fields?.length ? { create: this.mapFields(input.fields) } : undefined
      },
      include: { fields: { orderBy: { order: 'asc' } } }
    });
  }

  async update(tenantId: string, id: string, input: UpdateFormDto) {
    await this.get(tenantId, id);
    if (input.fields) {
      await this.prisma.formField.deleteMany({ where: { formId: id } });
    }
    return this.prisma.form.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        isPublic: input.isPublic,
        active: input.active,
        fields: input.fields ? { create: this.mapFields(input.fields) } : undefined
      },
      include: { fields: { orderBy: { order: 'asc' } } }
    });
  }

  async listSubmissions(tenantId: string, formId: string) {
    await this.get(tenantId, formId);
    return this.prisma.formSubmission.findMany({
      where: { tenantId, formId },
      orderBy: { createdAt: 'desc' },
      take: 200
    });
  }

  // ---------------- Public render + submit ----------------

  /** Public form definition by id (globally unique). Throws if not public/active. */
  async publicGet(formId: string) {
    const form = await this.prisma.form.findUnique({
      where: { id: formId },
      include: { fields: { orderBy: { order: 'asc' } } }
    });
    if (!form || !form.isPublic || !form.active) throw new NotFoundException('Form not available');
    return {
      id: form.id,
      name: form.name,
      description: form.description,
      fields: form.fields.map((f) => ({
        key: f.key,
        label: f.label,
        type: f.type,
        required: f.required,
        options: f.options,
        conditionalOnFieldId: f.conditionalOnFieldId,
        conditionalValue: f.conditionalValue
      }))
    };
  }

  /**
   * Public submission: validate required fields, create/link a Member from the
   * PROFILE fields, persist the submission (with DPA consent), then fire the
   * FORM_SUBMITTED automations.
   */
  async submit(formId: string, input: SubmitFormDto, ipAddress?: string) {
    const form = await this.prisma.form.findUnique({
      where: { id: formId },
      include: { fields: { orderBy: { order: 'asc' } } }
    });
    if (!form || !form.isPublic || !form.active) throw new NotFoundException('Form not available');

    const answers = input.answers ?? {};
    for (const field of form.fields) {
      if (field.required && this.isBlank(answers[field.key])) {
        throw new BadRequestException(`Missing required field: ${field.label}`);
      }
    }

    const memberId = await this.resolveOrCreateMember(form.tenantId, form.orgUnitId, form.fields, answers);

    const submission = await this.prisma.formSubmission.create({
      data: {
        tenantId: form.tenantId,
        formId: form.id,
        memberId,
        answers: answers as Prisma.InputJsonValue,
        consent: input.consent ?? false,
        consentAt: input.consent ? new Date() : null,
        ipAddress
      }
    });

    await this.engine.handleEvent(form.tenantId, AutomationTrigger.FORM_SUBMITTED, {
      formId: form.id,
      memberId: memberId ?? undefined,
      answers
    });

    return { submissionId: submission.id, memberId };
  }

  // ---------------- helpers ----------------

  private async resolveOrCreateMember(
    tenantId: string,
    orgUnitId: string | null,
    fields: { key: string; type: string; profileMapping: string | null }[],
    answers: Record<string, unknown>
  ): Promise<string | null> {
    const profile = this.extractProfile(fields, answers);

    // Link to an existing member by email or phone before creating a new one.
    const existing = await this.prisma.member.findFirst({
      where: {
        tenantId,
        OR: [
          profile.email ? { email: profile.email } : undefined,
          profile.phone ? { phone: profile.phone } : undefined
        ].filter(Boolean) as Prisma.MemberWhereInput[]
      },
      select: { id: true }
    });
    if (existing) return existing.id;

    const orgUnit = orgUnitId
      ? await this.prisma.orgUnit.findFirst({ where: { id: orgUnitId, tenantId }, select: { id: true } })
      : await this.prisma.orgUnit.findFirst({ where: { tenantId }, orderBy: { level: 'asc' }, select: { id: true } });
    if (!orgUnit) return null; // No org unit to attach a member to — keep the submission only.

    const member = await this.prisma.member.create({
      data: {
        tenantId,
        orgUnitId: orgUnit.id,
        memberNumber: `WEB-${randomUUID().slice(0, 8).toUpperCase()}`,
        fullName: profile.fullName || 'Guest',
        email: profile.email,
        phone: profile.phone,
        occupation: profile.occupation,
        address: profile.address,
        // A connection card is a first-time visitor until staff promote them.
        status: 'VISITOR'
      },
      select: { id: true }
    });
    return member.id;
  }

  private extractProfile(
    fields: { key: string; type: string; profileMapping: string | null }[],
    answers: Record<string, unknown>
  ): Record<string, string | undefined> {
    const profile: Record<string, string | undefined> = {};
    for (const field of fields) {
      if (field.type !== 'PROFILE' || !field.profileMapping) continue;
      if (!PROFILE_WRITABLE.has(field.profileMapping)) continue;
      const value = answers[field.key];
      if (typeof value === 'string' && value.trim()) profile[field.profileMapping] = value.trim();
    }
    return profile;
  }

  private mapFields(fields: FormFieldDto[]): Prisma.FormFieldCreateWithoutFormInput[] {
    return fields.map((field, index) => ({
      order: index,
      key: field.key,
      label: field.label,
      type: field.type,
      required: field.required ?? false,
      options: field.options ?? [],
      profileMapping: field.profileMapping,
      conditionalOnFieldId: field.conditionalOnFieldId,
      conditionalValue: field.conditionalValue
    }));
  }

  private isBlank(value: unknown): boolean {
    return value == null || (typeof value === 'string' && value.trim() === '');
  }
}
