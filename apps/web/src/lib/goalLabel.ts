/** The system Goal is stored as "Việc chung" but shown as "General". */
export const goalLabel = (g: { title: string; isSystem?: boolean } | null | undefined): string =>
  !g ? 'General' : g.isSystem ? 'General' : g.title;
