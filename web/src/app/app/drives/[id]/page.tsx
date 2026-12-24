'use client';

import { useParams } from 'next/navigation';
import React from 'react';
import { useLoad } from '@/lib/api';
import { Ready, useMe } from '@/lib/ui';
import { Recruiter } from '@/parts/Recruiter';
import { StudentDrive } from '@/parts/StudentDrive';

export default function DrivePage() {
  const { id } = useParams<{ id: string }>();
  const { me } = useMe();
  const page = useLoad(`/drives/${id}`);
  return <Ready of={page}>{(d: any) => (me.role === 'student' ? <StudentDrive d={d} reload={page.reload} /> : <Recruiter d={d} reload={page.reload} />)}</Ready>;
}
