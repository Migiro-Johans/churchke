import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AccountingModule } from './accounting/accounting.module';
import { AdminModule } from './admin/admin.module';
import { AttendanceModule } from './attendance/attendance.module';
import { AuthModule } from './auth/auth.module';
import { CommunicationsModule } from './communications/communications.module';
import { PrismaService } from './common/prisma.service';
import { DepartmentsModule } from './departments/departments.module';
import { EventsModule } from './events/events.module';
import { FormsModule } from './forms/forms.module';
import { GivingModule } from './giving/giving.module';
import { GroupsModule } from './groups/groups.module';
import { HealthModule } from './health/health.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { MembershipModule } from './membership/membership.module';
import { ErpModule } from './modules/erp.module';
import { PortalModule } from './portal/portal.module';
import { ProjectsModule } from './projects/projects.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { WorkflowsModule } from './workflows/workflows.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    ScheduleModule.forRoot(),
    AuthModule,
    AccountingModule,
    GivingModule,
    HealthModule,
    MembershipModule,
    IntegrationsModule,
    ErpModule,
    PortalModule,
    ProjectsModule,
    CommunicationsModule,
    AttendanceModule,
    DepartmentsModule,
    GroupsModule,
    EventsModule,
    AdminModule,
    WorkflowsModule,
    FormsModule,
    SchedulerModule
  ],
  providers: [
    PrismaService,
    { provide: APP_GUARD, useClass: ThrottlerGuard }
  ]
})
export class AppModule {}
