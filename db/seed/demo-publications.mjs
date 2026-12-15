// Synthetic publication records for the demo workspaces.
//
// Everything here is invented: titles, author names, venues and identifiers.
// The venues are fictional on purpose and every DOI uses the prefix 10.5555,
// which is reserved for tests and examples, so nothing can be mistaken for a
// real article. Topics follow the pilot ontology in PROJECT_SPEC.md section 5;
// no real publication list was consulted.
//
// The set is shaped to exercise the catalog rules: two preprints that are
// earlier versions of journal articles, works of every relation to the group,
// records without a DOI, dates of different precision and a year with nothing.

const NORTH = 'Northfield Computational Materials Lab (fictional)';
const ELSEWHERE = 'Eastmoor Institute of Technology (fictional)';
const PARTNER = 'Kessler Battery Research Centre (fictional)';

const rivera = { name: 'A. Rivera', affiliation: NORTH };
const riveraBefore = { name: 'A. Rivera', affiliation: ELSEWHERE };
const okafor = { name: 'S. Okafor', affiliation: NORTH };
const lindqvist = { name: 'T. Lindqvist', affiliation: NORTH };
const haddad = { name: 'N. Haddad', affiliation: NORTH };
const moreau = { name: 'C. Moreau', affiliation: PARTNER };
const tanaka = { name: 'R. Tanaka', affiliation: PARTNER };
const brandt = { name: 'E. Brandt', affiliation: ELSEWHERE };

const JCM = 'Demo Journal of Computational Materials (fictional)';
const LETTERS = 'Demo Letters in Electrochemistry (fictional)';
const KINETICS = 'Demo Reviews of Chemical Kinetics (fictional)';
const RXIV = 'DemoRxiv (fictional preprint server)';
const PROC = 'Proceedings of the Demo Symposium on Battery Modelling (fictional)';

const doi = (suffix) => `10.5555/atlas-demo.${suffix}`;

export const northfieldPublications = [
  { key: 'n01', title: 'Hybrid functional study of lithium vacancy migration in a layered oxide', type: 'journal_article', date: '2016-01-01', precision: 'year', venue: JCM, doi: doi('2016.001'), relation: 'prior_affiliation', authors: [riveraBefore, brandt] },
  { key: 'n02', title: 'Transition state search for polysulfide dissociation on a carbon host', type: 'journal_article', date: '2017-05-01', precision: 'month', venue: KINETICS, doi: doi('2017.001'), relation: 'prior_affiliation', authors: [brandt, riveraBefore] },
  { key: 'n03', title: 'Solvation structure of lithium ions in ether electrolytes from ab initio molecular dynamics', type: 'journal_article', date: '2019-03-14', precision: 'day', venue: LETTERS, doi: doi('2019.001'), relation: 'group_led', authors: [lindqvist, rivera] },
  { key: 'n04', title: 'Kinetic Monte Carlo model of solid electrolyte interphase growth on lithium metal', type: 'journal_article', date: '2019-09-02', precision: 'day', venue: JCM, doi: doi('2019.002'), relation: 'group_led', authors: [haddad, lindqvist, rivera] },
  { key: 'n05', title: 'Reduction pathways of carbonate solvents at a lithium surface', type: 'conference_paper', date: '2019-11-01', precision: 'month', venue: PROC, doi: null, relation: 'group_led', authors: [lindqvist, rivera] },
  { key: 'n06', title: 'Benchmark of exchange-correlation functionals for sulfur cathode intermediates', type: 'journal_article', date: '2020-02-20', precision: 'day', venue: JCM, doi: doi('2020.001'), relation: 'group_led', authors: [haddad, rivera] },
  { key: 'n07', title: 'Operando spectroscopy and simulation of polysulfide shuttling', type: 'journal_article', date: '2020-06-11', precision: 'day', venue: LETTERS, doi: doi('2020.002'), relation: 'collaboration', authors: [moreau, tanaka, lindqvist, rivera] },
  { key: 'n08', title: 'Continuum model of lithium plating with a concentration-dependent diffusivity', type: 'journal_article', date: '2020-10-05', precision: 'day', venue: JCM, doi: doi('2020.003'), relation: 'group_led', authors: [haddad, rivera] },
  { key: 'n09', title: 'Machine-learned interatomic potential for a sulfurized polymer cathode', type: 'preprint', date: '2022-11-18', precision: 'day', venue: RXIV, doi: doi('2022.901'), relation: 'group_led', authors: [okafor, haddad, rivera], versionOf: 'n10' },
  { key: 'n10', title: 'Machine-learned interatomic potential for a sulfurized polymer cathode', type: 'journal_article', date: '2023-04-27', precision: 'day', venue: JCM, doi: doi('2023.001'), relation: 'group_led', authors: [okafor, haddad, rivera] },
  { key: 'n11', title: 'Ion transport barriers in a metal–organic framework separator coating', type: 'journal_article', date: '2022-03-09', precision: 'day', venue: JCM, doi: doi('2022.001'), relation: 'group_led', authors: [lindqvist, okafor, rivera] },
  { key: 'n12', title: 'Electrolyte decomposition products at high voltage: a combined experimental and computational study', type: 'journal_article', date: '2022-07-21', precision: 'day', venue: LETTERS, doi: doi('2022.002'), relation: 'collaboration', authors: [tanaka, moreau, haddad, rivera] },
  { key: 'n13', title: 'Physics-informed neural network for a one-dimensional diffusion–reaction electrode model', type: 'conference_paper', date: '2022-09-01', precision: 'month', venue: PROC, doi: null, relation: 'group_led', authors: [okafor, rivera] },
  { key: 'n14', title: 'Rate constants for lithium polysulfide conversion from nudged elastic band calculations', type: 'journal_article', date: '2023-01-30', precision: 'day', venue: KINETICS, doi: doi('2023.002'), relation: 'group_led', authors: [haddad, okafor, rivera] },
  { key: 'n15', title: 'Mechanical stability of the lithium metal interphase under cycling', type: 'journal_article', date: '2023-08-15', precision: 'day', venue: LETTERS, doi: doi('2023.003'), relation: 'collaboration', authors: [moreau, okafor, rivera] },
  { key: 'n16', title: 'Multiscale simulation of lithium–sulfur cells: from elementary steps to discharge curves', type: 'thesis', date: '2023-01-01', precision: 'year', venue: 'Doctoral thesis, Northfield University (fictional)', doi: null, relation: 'group_led', authors: [haddad] },
  { key: 'n17', title: 'Active learning of a potential for electrolyte–electrode interfaces', type: 'preprint', date: '2024-02-06', precision: 'day', venue: RXIV, doi: doi('2024.901'), relation: 'group_led', authors: [okafor, rivera], versionOf: 'n18' },
  { key: 'n18', title: 'Active learning of a machine-learned potential for electrolyte–electrode interfaces', type: 'journal_article', date: '2024-09-12', precision: 'day', venue: JCM, doi: doi('2024.001'), relation: 'group_led', authors: [okafor, lindqvist, rivera] },
  { key: 'n19', title: 'Dendrite suppression by an artificial interphase: simulation-guided design', type: 'journal_article', date: '2024-05-23', precision: 'day', venue: LETTERS, doi: doi('2024.002'), relation: 'collaboration', authors: [tanaka, okafor, moreau, rivera] },
  { key: 'n20', title: 'A perspective on kinetic modelling of conversion cathodes', type: 'journal_article', date: '2025-03-03', precision: 'day', venue: KINETICS, doi: doi('2025.001'), relation: 'unverified', authors: [rivera, moreau] },
  { key: 'n21', title: 'Coupling kinetic Monte Carlo to a continuum electrolyte model', type: 'journal_article', date: '2025-10-16', precision: 'day', venue: JCM, doi: doi('2025.002'), relation: 'group_led', authors: [okafor, haddad, rivera] },
  { key: 'n22', title: 'Electrolyte additives for sulfurized polymer cathodes', type: 'book_chapter', date: '2025-01-01', precision: 'year', venue: 'Demo Handbook of Battery Electrolytes (fictional)', doi: null, relation: 'unverified', authors: [moreau, rivera] },
];

const HARBOR = 'Harbor Biophysics Group (fictional)';
const nair = { name: 'P. Nair', affiliation: HARBOR };
const martins = { name: 'L. Martins', affiliation: HARBOR };

export const harborPublications = [
  { key: 'h01', title: 'Free energy of ion permeation through a model membrane channel', type: 'journal_article', date: '2023-06-08', precision: 'day', venue: 'Demo Journal of Membrane Biophysics (fictional)', doi: doi('harbor.2023.001'), relation: 'group_led', authors: [martins, nair] },
  { key: 'h02', title: 'Choosing the integration time step for constrained lipid simulations', type: 'journal_article', date: '2024-11-19', precision: 'day', venue: 'Demo Journal of Membrane Biophysics (fictional)', doi: doi('harbor.2024.001'), relation: 'group_led', authors: [nair] },
  { key: 'h03', title: 'Water permeability of a lipid bilayer from umbrella sampling', type: 'preprint', date: '2025-07-02', precision: 'day', venue: RXIV, doi: doi('harbor.2025.901'), relation: 'group_led', authors: [martins, nair] },
];
