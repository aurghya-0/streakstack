import { describe, expect, it } from 'vitest';
import { parseContributionCalendar } from '../lib/github';

function cell(date: string, id: string, level = 1): string {
  return `<td tabindex="0" data-date="${date}" id="${id}" data-level="${level}" class="ContributionCalendar-day">`;
}

function tooltip(id: string, text: string): string {
  return `<tool-tip style="pointer-events: none;" for="${id}" data-direction="n">${text}</tool-tip>`;
}

describe('parseContributionCalendar', () => {
  it('reads exact counts from tooltips, sorts days, and fills gaps', () => {
    const html = `
      <table>
        <tbody>
          <tr>
            ${cell('2026-12-22', 'contribution-day-component-1-2', 4)}
            ${cell('2026-12-20', 'contribution-day-component-1-0', 0)}
            ${cell('2026-12-21', 'contribution-day-component-1-1', 2)}
          </tr>
        </tbody>
      </table>
      ${tooltip('contribution-day-component-1-2', '12 contributions on December 22nd.')}
      ${tooltip('contribution-day-component-1-0', 'No contributions on December 20th.')}
      ${tooltip('contribution-day-component-1-1', '1 contribution on December 21st.')}
    `;

    expect(parseContributionCalendar(html)).toEqual([
      { date: '2026-12-20', count: 0 },
      { date: '2026-12-21', count: 1 },
      { date: '2026-12-22', count: 12 },
    ]);
  });

  it('fills missing calendar days with zero', () => {
    const html = `
      ${cell('2026-12-20', 'contribution-day-component-0-0', 1)}
      ${cell('2026-12-22', 'contribution-day-component-0-2', 1)}
      ${tooltip('contribution-day-component-0-0', '3 contributions on December 20th.')}
      ${tooltip('contribution-day-component-0-2', '4 contributions on December 22nd.')}
    `;

    expect(parseContributionCalendar(html)).toEqual([
      { date: '2026-12-20', count: 3 },
      { date: '2026-12-21', count: 0 },
      { date: '2026-12-22', count: 4 },
    ]);
  });

  it('ignores unrelated cells and tooltips', () => {
    const html = `
      <td data-foo="bar">not a day</td>
      ${cell('2026-12-21', 'contribution-day-component-0-0', 1)}
      <tool-tip for="some-other-tooltip">9 contributions on December 21st.</tool-tip>
      ${tooltip('contribution-day-component-0-0', '2 contributions on December 21st.')}
    `;

    expect(parseContributionCalendar(html)).toEqual([
      { date: '2026-12-21', count: 2 },
    ]);
  });

  it('falls back to data-level if a single tooltip is missing', () => {
    const html = `
      ${cell('2026-12-20', 'contribution-day-component-0-0', 1)}
      ${cell('2026-12-21', 'contribution-day-component-0-1', 3)}
      ${tooltip('contribution-day-component-0-0', '2 contributions on December 20th.')}
    `;

    expect(parseContributionCalendar(html)).toEqual([
      { date: '2026-12-20', count: 2 },
      { date: '2026-12-21', count: 3 },
    ]);
  });

  it('throws when the markup has cells but no tooltips at all', () => {
    const html = cell('2026-12-21', 'contribution-day-component-0-0', 1);
    expect(() => parseContributionCalendar(html)).toThrow(
      /unexpected format/i,
    );
  });

  it('throws when there is no calendar at all', () => {
    expect(() => parseContributionCalendar('<html><body>nope</body></html>')).toThrow(
      /unexpected format/i,
    );
  });
});
