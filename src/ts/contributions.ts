/**
 * Calendrier d'activité GitHub (53 semaines), dessiné à partir de data/contributions.json.
 * Aucune requête vers GitHub : le fichier est régénéré chaque jour par update-profile-cards.yml.
 */

import type { ContributionsData } from '../types/portfolio';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_LABELS: Array<[number, string]> = [[0, 'lun.'], [2, 'mer.'], [4, 'ven.']];

const numberFormat = new Intl.NumberFormat('fr-FR');
const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' });

document.addEventListener('DOMContentLoaded', () => {
  loadContributions();
});

async function loadContributions(): Promise<void> {
  const container = document.getElementById('github-activity');
  if (!container) return;

  try {
    const response = await fetch('data/contributions.json');
    if (!response.ok) throw new Error(`Erreur HTTP: ${response.status}`);
    const data = (await response.json()) as ContributionsData;
    if (!data?.days?.length) return;
    render(container, data);
  } catch (error) {
    // Sans données, le conteneur reste vide et masqué par le CSS (.activity:empty)
    console.error('Erreur lors du chargement du calendrier d\'activité:', error);
  }
}

// Seuils des niveaux 1 à 3 : quartiles des jours actifs, comme le calendrier de GitHub
function thresholds(days: number[]): [number, number, number] {
  const active = days.filter((n) => n > 0).sort((a, b) => a - b);
  if (!active.length) return [1, 1, 1];
  const q = (ratio: number) => active[Math.min(active.length - 1, Math.floor(active.length * ratio))];
  return [q(0.25), q(0.5), q(0.75)];
}

function level(count: number, [q1, q2, q3]: [number, number, number]): number {
  if (count === 0) return 0;
  if (count <= q1) return 1;
  if (count <= q2) return 2;
  if (count <= q3) return 3;
  return 4;
}

function plural(count: number): string {
  return `${numberFormat.format(count)} contribution${count > 1 ? 's' : ''}`;
}

function render(container: HTMLElement, data: ContributionsData): void {
  const start = Date.parse(`${data.start}T00:00:00Z`);
  const limits = thresholds(data.days);
  const parts: string[] = [];
  let lastMonthWeek = -Infinity;

  data.days.forEach((count, index) => {
    const date = new Date(start + index * DAY_MS);
    const week = Math.floor(index / 7);
    const weekday = index % 7;

    // Libellé du mois sur la semaine qui contient le 1er, sans chevaucher le précédent
    if (date.getUTCDate() === 1 && week - lastMonthWeek >= 3 && week < Math.ceil(data.days.length / 7) - 1) {
      parts.push(`<span class="activity-month" style="grid-column: ${week + 2} / span 3">${monthFormat.format(date)}</span>`);
      lastMonthWeek = week;
    }

    parts.push(
      `<span class="activity-cell" data-level="${level(count, limits)}" style="grid-column: ${week + 2}; grid-row: ${weekday + 2}" title="${plural(count)} le ${dateFormat.format(date)}"></span>`
    );
  });

  for (const [weekday, label] of WEEKDAY_LABELS) {
    parts.push(`<span class="activity-weekday" style="grid-row: ${weekday + 2}">${label}</span>`);
  }

  const period = `du ${dateFormat.format(new Date(start))} au ${dateFormat.format(new Date(`${data.end}T00:00:00Z`))}`;
  const legend = [0, 1, 2, 3, 4].map((l) => `<span class="activity-cell" data-level="${l}"></span>`).join('');

  container.innerHTML = `
    <figcaption class="activity-head">
      <p class="activity-total"><strong>${plural(data.total)}</strong> sur les 12 derniers mois</p>
      <p class="activity-legend" aria-hidden="true">Moins ${legend} Plus</p>
    </figcaption>
    <div class="activity-scroll">
      <div class="activity-graph" role="img" aria-label="Calendrier des contributions GitHub : ${plural(data.total)} ${period}">
        ${parts.join('')}
      </div>
    </div>
  `;

  // Sur petit écran, le calendrier défile : on montre d'abord les semaines récentes
  const scroller = container.querySelector<HTMLElement>('.activity-scroll');
  if (scroller) scroller.scrollLeft = scroller.scrollWidth;
}
