// Design-preview fixture only: every name, contact and number here is a PLACEHOLDER.
// It is not real data and must never ship in public/data/officials.json.
import type { OfficialsData } from '../../types';

export const FIXTURE_ASSEMBLIES = [
  { id: 'asikuma-odoben-brakwa', label: 'Asikuma Odoben Brakwa (everything filled in)' },
  { id: 'accra', label: 'Accra Metropolitan (partly filled)' },
  { id: 'guan', label: 'Guan (almost nothing, no boundary)' },
] as const;

const accessed = '2026-12-23';

export const OFFICIALS_FIXTURE: OfficialsData = {
  meta: {
    asOf: '2026-12-23',
    notes: ['Sample data for the design preview. Names, contacts and figures are placeholders.'],
  },
  sources: [
    { url: 'https://example.org/sample/assembly-leadership', title: 'Sample source: assembly leadership listing (placeholder)', accessed },
    { url: 'https://example.org/sample/assembly-contacts', title: 'Sample source: assembly contact page (placeholder)', accessed },
    { url: 'https://example.org/sample/census-2021', title: 'Sample source: 2021 census district tables (placeholder)', accessed },
    { url: 'https://example.org/sample/members-of-parliament', title: 'Sample source: Members of Parliament directory (placeholder)', accessed },
    { url: 'https://example.org/sample/nominations-2025', title: 'Sample source: chief executive nominations list (placeholder)', accessed },
    { url: 'https://example.org/sample/unused', title: 'Sample source that no page cites (should never appear)', accessed },
  ],
  mps: {
    'Asikuma-Odoben-Brakwa': {
      name: 'Sample Name B', party: 'Party A', role: 'Member of Parliament', since: '2025-01-07',
      note: 'Sample note: placeholder text to test how a short note wraps under the name.', sources: [3],
    },
    'Ablekuma South': { name: 'Sample Name C', party: 'Party B', role: 'Member of Parliament', since: '2025-01-07', sources: [3] },
    'Odododiodio': {
      name: '', role: 'Member of Parliament', status: 'vacant',
      note: 'Placeholder: this seat is shown as vacant to test the empty state.', sources: [3],
    },
    'Okaikwei Central': { name: 'Sample Name D', party: 'Independent', role: 'Member of Parliament', sources: [3] },
    // 'Okaikwei South' left out on purpose: "Not yet listed"
  },
  assemblies: {
    'asikuma-odoben-brakwa': {
      chiefExecutive: {
        name: 'Sample Name A', role: 'District Chief Executive (DCE)', since: '2025-04', status: 'confirmed', sources: [0],
      },
      website: { url: 'https://aobda.gov.gh/', checked: '2026-12-23' },
      contact: {
        address: 'Placeholder address\nP.O. Box 00, Breman Asikuma',
        phone: '+233 00 000 0000 / +233 00 000 0001',
        email: 'info@example.org',
        digitalAddress: 'XX-0000-0000',
        sources: [1],
      },
      population2021: { value: 123456, sources: [2] },
    },
    'accra': {
      chiefExecutive: { name: 'Sample Name E', role: 'Metropolitan Chief Executive (MCE)', status: 'nominated', sources: [4] },
      contact: { address: 'Placeholder address, Accra', sources: [1] },
    },
    // 'guan' left out on purpose: every section shows its empty state
  },
};
