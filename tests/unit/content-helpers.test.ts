import { describe, expect, it } from 'vitest';
import type { Image, Project } from '@/content/schema';
import { currentJob, onStage, projectCategories, visible } from '@/lib/content';

const statuses = ['verified', 'confirm', 'todo', 'approval'] as const;

describe('visible', () => {
  it('keeps only verified items', () => {
    const items = statuses.map((status) => ({ id: status, status }));
    expect(visible(items).map((item) => item.id)).toEqual(['verified']);
  });
});

describe('onStage', () => {
  const project = (fields: Partial<Project>) => fields as Project;
  const cover = { src: '/x.jpg' } as Image;

  // A screen in the room is a picture: without one there is nothing to light.
  it('needs a featured project that has a picture', () => {
    expect(onStage(project({ featured: true, cover }))).toBe(true);
    expect(onStage(project({ featured: true }))).toBe(false);
    expect(onStage(project({ featured: false, cover }))).toBe(false);
  });
});

describe('currentJob', () => {
  it('is the job without an end date', () => {
    expect(currentJob()?.slug).toBe('bosslabs');
  });
});

describe('projectCategories', () => {
  it('has the three filters of /projects, in project order', () => {
    expect(projectCategories()).toEqual([
      { value: 'app', label: 'Apps' },
      { value: 'testing', label: 'Testing' },
      { value: 'automation', label: 'Automation' },
    ]);
  });
});
