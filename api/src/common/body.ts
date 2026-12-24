import { BadRequestException, type PipeTransform } from '@nestjs/common';
import type { z, ZodType } from 'zod';

/** Checks what was sent against a description of it, and says in words what is wrong. */
export class Checked<T> implements PipeTransform<unknown, T> {
  constructor(private readonly want: ZodType<T>) {}
  transform(value: unknown): T {
    const r = this.want.safeParse(value ?? {});
    if (r.success) return r.data;
    const first = r.error.issues[0];
    throw new BadRequestException(first.message.startsWith('Invalid') || first.message.startsWith('Expected') ? `Check “${first.path.join('.') || 'the form'}”.` : first.message);
  }
}
export const checked = <S extends ZodType>(schema: S) => new Checked<z.infer<S>>(schema);
