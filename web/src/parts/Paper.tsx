'use client';

import React, { useState } from 'react';
import { api, field } from '@/lib/api';
import { Button, Field, toast, useBusy } from '@/lib/ui';

interface Q {
  topic: string;
  text: string;
  options: string[];
  answer: number;
  marks: number;
}
const blank = (): Q => ({ topic: 'General', text: '', options: ['', '', '', ''], answer: 0, marks: 1 });

/**
 * Questions from plain text, the way people already keep them:
 *   What does SQL stand for?
 *   Simple Query Language
 *   * Structured Query Language
 * A star marks the right one, an empty line ends the question.
 */
export function fromText(text: string): Q[] {
  return text.split(/\n\s*\n/).map((block) => block.split('\n').map((l) => l.trim()).filter(Boolean)).filter((l) => l.length >= 3).map((l) => {
    const [head, ...options] = l;
    const topic = head.match(/^\[(.+?)\]\s*/);
    return { topic: topic?.[1] || 'General', text: head.replace(/^\[(.+?)\]\s*/, '').replace(/^\d+[.)]\s*/, ''), options: options.map((o) => o.replace(/^\*\s*/, '').replace(/^[a-f][.)]\s*/i, '')).slice(0, 6), answer: Math.max(0, options.findIndex((o) => o.startsWith('*'))), marks: 1 };
  });
}

/** Writing a test: every question is a small sheet. */
export function Paper({ drive, paper, done, cancel }: { drive: any; paper: any; done: () => Promise<unknown>; cancel?: () => void }) {
  const t = paper.test;
  const [qs, setQs] = useState<Q[]>(paper.questions.length ? paper.questions.map((q: any) => ({ topic: q.topic, text: q.text, options: q.options, answer: q.answer, marks: q.marks })) : [blank()]);
  const [paste, setPaste] = useState('');
  const { busy, run } = useBusy();
  const put = (i: number, q: Partial<Q>) => setQs((l) => l.map((x, k) => (k === i ? { ...x, ...q } : x)));
  const marks = qs.reduce((n, q) => n + Number(q.marks || 0), 0);
  const send = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const questions = qs.map((q) => {
      const options = q.options.map((o) => o.trim());
      const right = options[q.answer];
      const kept = options.filter(Boolean);
      return { ...q, options: kept, answer: Math.max(0, kept.indexOf(right)) };
    });
    void run(async () => {
      await api(`/drives/${drive.id}/paper`, 'PUT', { title: f.title, minutes: f.minutes, minus: f.minus, pass_mark: f.pass_mark, opens_at: new Date(f.opens_at).toISOString(), closes_at: new Date(f.closes_at).toISOString(), questions });
      await done();
    }, 'The test is ready');
  };
  return (
    <form className="maker-form" onSubmit={send}>
      <div className="paper form">
        <h2>{t ? 'Change the test' : 'Write a test'}</h2>
        <Field label="Title" wide>
          <input name="title" required minLength={3} defaultValue={t?.title || 'First round'} />
        </Field>
        <Field label="Opens">
          <input name="opens_at" type="datetime-local" required defaultValue={field(t ? new Date(t.opens_at) : new Date())} />
        </Field>
        <Field label="Closes">
          <input name="closes_at" type="datetime-local" required defaultValue={field(t ? new Date(t.closes_at) : new Date(Date.now() + 2 * 86_400_000))} />
        </Field>
        <Field label="Minutes for each student">
          <input name="minutes" type="number" min={1} max={240} required defaultValue={t?.minutes || 30} />
        </Field>
        <Field label="A wrong answer takes off">
          <select name="minus" defaultValue={String(Number(t?.minus ?? 0.25))}>
            <option value="0">Nothing</option>
            <option value="0.25">A quarter of its marks</option>
            <option value="0.33">A third of its marks</option>
            <option value="0.5">Half of its marks</option>
          </select>
        </Field>
        <Field label="Marks to pass">
          <input name="pass_mark" type="number" min={0} required defaultValue={t?.pass_mark ?? 8} />
        </Field>
      </div>
      {qs.map((q, i) => (
        <fieldset key={i} className="paper q">
          <legend>Question {i + 1}</legend>
          <textarea rows={2} required minLength={3} aria-label={`Question ${i + 1}`} value={q.text} onChange={(e) => put(i, { text: e.target.value })} placeholder="What do you ask?" />
          {q.options.map((o, k) => (
            <label key={k} className="opt">
              <input type="radio" name={`right-${i}`} checked={q.answer === k} onChange={() => put(i, { answer: k })} aria-label={`Option ${k + 1} is right`} />
              <input value={o} onChange={(e) => put(i, { options: q.options.map((x, n) => (n === k ? e.target.value : x)) })} placeholder={`Option ${k + 1}`} aria-label={`Option ${k + 1}`} required={k < 2 || q.answer === k} />
            </label>
          ))}
          <div className="q-foot">
            <label>
              Topic <input value={q.topic} onChange={(e) => put(i, { topic: e.target.value })} />
            </label>
            <label>
              Marks <input type="number" min={1} max={20} value={q.marks} onChange={(e) => put(i, { marks: +e.target.value })} />
            </label>
            {qs.length > 1 && (
              <button type="button" className="quiet" onClick={() => setQs((l) => l.filter((_, k) => k !== i))}>
                Remove
              </button>
            )}
          </div>
        </fieldset>
      ))}
      <Button kind="plain" onClick={() => setQs((l) => [...l, blank()])}>
        Another question
      </Button>
      <details className="paper">
        <summary>Paste many at once</summary>
        <p className="soft">One question per block, an empty line between them. A star marks the right answer, and [Topic] in front is optional.</p>
        <textarea rows={7} value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="Questions as text" placeholder={'[Databases] What does SQL stand for?\nSimple Query Language\n* Structured Query Language'} />
        <Button
          kind="plain"
          onClick={() => {
            const more = fromText(paste);
            setQs((l) => [...l.filter((q) => q.text.trim()), ...more]);
            setPaste('');
            toast(more.length ? `${more.length} ${more.length === 1 ? 'question' : 'questions'} added` : 'No questions found in there');
          }}
        >
          Add them
        </Button>
      </details>
      <div className="tray">
        <b>
          {qs.length} {qs.length === 1 ? 'question' : 'questions'}, {marks} marks
        </b>
        <Button type="submit" busy={busy}>
          Save the test
        </Button>
        {cancel && (
          <Button kind="plain" onClick={cancel}>
            Never mind
          </Button>
        )}
      </div>
    </form>
  );
}
