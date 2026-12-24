import { z } from 'zod';
import { certifications as rawCertifications } from './certifications';
import { education as rawEducation } from './education';
import { experience as rawExperience } from './experience';
import { qaAreas as rawQaAreas } from './method';
import { profile as rawProfile } from './profile';
import { projects as rawProjects } from './projects';
import {
  Certification,
  Education,
  Experience,
  Profile,
  Project,
  QaArea,
  SkillGroup,
} from './schema';
import { skills as rawSkills } from './skills';

// Parsed at import: invalid content throws, which fails `next build` and `pnpm test`.
function parse<S extends z.ZodType>(name: string, schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new Error(`Invalid content in src/content/${name}:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const profile = parse('profile.ts', Profile, rawProfile);
export const projects = parse('projects.ts', z.array(Project), rawProjects);
export const experience = parse('experience.ts', z.array(Experience), rawExperience);
export const skills = parse('skills.ts', z.array(SkillGroup), rawSkills);
export const certifications = parse('certifications.ts', z.array(Certification), rawCertifications);
export const education = parse('education.ts', z.array(Education), rawEducation);
export const qaAreas = parse('method.ts', z.array(QaArea), rawQaAreas);

export const allContent = {
  profile,
  projects,
  experience,
  skills,
  certifications,
  education,
  qaAreas,
};
