import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { z } from 'zod';
import { checked } from '../common/body';
import { For, Me, type Person } from '../common/session';
import { BRANCHES } from '../rules';
import { DrivesService, type NewDrive } from './drives.service';

const Id = () => Param('id', ParseUUIDPipe);
const Drive = z.object({
  company_id: z.string().uuid().optional(),
  title: z.string().trim().min(3, 'Give the drive a title.').max(120),
  kind: z.enum(['job', 'internship']),
  place: z.string().trim().max(80).default(''),
  ctc: z.coerce.number().min(0).max(300, 'The pay is in lakhs a year.'),
  about: z.string().trim().max(5000).default(''),
  skills: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  branches: z.array(z.enum(BRANCHES)).min(1, 'Choose at least one branch.'),
  min_cgpa: z.coerce.number().min(0).max(10),
  max_backlogs: z.coerce.number().int().min(0).max(20),
  grad_year: z.coerce.number().int().min(2020).max(2040),
  apply_by: z.string().refine((s) => !isNaN(Date.parse(s)), 'Choose the last date to apply.'),
});
const Move = z.object({ ids: z.array(z.string().uuid()).min(1, 'Choose at least one person.').max(500), to: z.enum(['applied', 'test', 'interview', 'rejected']), note: z.string().trim().max(500).default('') });

@Controller()
export class DrivesController {
  constructor(private readonly drives: DrivesService) {}

  @Get('drives') list(@Me() me: Person) {
    return this.drives.list(me);
  }
  @Get('drives/:id') open(@Me() me: Person, @Id() id: string) {
    return this.drives.open(me, id);
  }
  @Post('drives') @For('company', 'office') create(@Me() me: Person, @Body(checked(Drive)) b: NewDrive) {
    return this.drives.create(me, b);
  }
  @Patch('drives/:id/status') @For('company', 'office') status(@Me() me: Person, @Id() id: string, @Body(checked(z.object({ status: z.enum(['open', 'closed']) }))) b: { status: 'open' | 'closed' }) {
    return this.drives.setStatus(me, id, b.status);
  }
  @Get('drives/:id/applicants') @For('company', 'office') applicants(@Me() me: Person, @Id() id: string) {
    return this.drives.applicants(me, id);
  }
  @Post('drives/:id/move') @For('company', 'office') move(@Me() me: Person, @Id() id: string, @Body(checked(Move)) b: z.infer<typeof Move>) {
    return this.drives.move(me, id, b.ids, b.to, b.note);
  }
  @Post('drives/:id/apply') @For('student') apply(@Me() me: Person, @Id() id: string) {
    return this.drives.apply(me, id);
  }
  @Get('applications') @For('student') mine(@Me() me: Person) {
    return this.drives.mine(me);
  }
  @Post('applications/:id/withdraw') @For('student') withdraw(@Me() me: Person, @Id() id: string) {
    return this.drives.withdraw(me, id);
  }
}
