const PROJECTS_URL = 'data/projects.json';

export async function loadProjects(fetchImpl = fetch) {
  const response = await fetchImpl(PROJECTS_URL);
  if (!response.ok) throw new Error('Unable to load projects.');
  const payload = await response.json();
  if (!Array.isArray(payload)) throw new Error('Project data must be an array.');
  return payload;
}

export function getProjectBySlug(projects, slug) {
  return projects.find((project) => project.slug === slug) ?? null;
}

/** The index's chapters, in reading order. A category missing here still appears, after these. */
export const CHAPTERS = {
  Tools: { latin: 'Instrumenta', english: 'The instruments' },
  Play: { latin: 'Ludus', english: 'The game' },
  Everyday: { latin: 'Cotidiana', english: 'Daily things' },
  Home: { latin: 'Domus', english: 'The house' },
  Reading: { latin: 'Litterae', english: 'The letters' }
};

export function getCategories(projects) {
  const used = new Set(projects.map((project) => project.category).filter(Boolean));
  return [...Object.keys(CHAPTERS).filter((name) => used.has(name)), ...[...used].filter((name) => !Object.hasOwn(CHAPTERS, name))];
}
