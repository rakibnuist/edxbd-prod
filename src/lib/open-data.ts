/**
 * Canonical external open-data publication records for EduExpress International.
 * Single source of truth used across /press, Dataset JSON-LD (Google Dataset Search),
 * and machine-readable AI discovery endpoints (/llms.txt, /llms-full.txt).
 */

export const OPEN_DATA_REPOSITORIES = {
  version: '2026.11.26.2',
  releaseDateIso: '2026-11-26T00:00:00Z',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  zenodoDoi: '10.5281/zenodo.24553975',
  zenodoDoiUrl: 'https://doi.org/10.5281/zenodo.24553975',
  zenodoRecordUrl: 'https://zenodo.org/records/24553975',
  zenodoConceptDoi: '10.5281/zenodo.24423800',
  zenodoConceptDoiUrl: 'https://doi.org/10.5281/zenodo.24423800',
  githubRepoUrl: 'https://github.com/rakibnuist/bangladesh-study-abroad-dataset',
  githubReleaseUrl: 'https://github.com/rakibnuist/bangladesh-study-abroad-dataset/releases/tag/v2026.11.26.2',
  githubRawBase: 'https://raw.githubusercontent.com/rakibnuist/bangladesh-study-abroad-dataset/main/data',
  kaggleUrl:
    'https://www.kaggle.com/datasets/abdullahalrakibww/bangladesh-study-abroad-china-cost-benchmark-2027',
  figshareDoi: '10.6084/m9.figshare.35151655',
  figshareDoiUrl: 'https://doi.org/10.6084/m9.figshare.35151655',
  figshareRecordUrl:
    'https://figshare.com/articles/dataset/Bangladesh_Global_Study_Abroad_Cost_Scholarship_Dataset_2027_32_Countries_416_Verified_Universities/35151655',
  harvardDataverseDoi: '10.7910/DVN/ZPC2NN',
  harvardDataverseDoiUrl: 'https://doi.org/10.7910/DVN/ZPC2NN',
  huggingFaceUrl: 'https://huggingface.co/datasets/rakibnuist/bangladesh-study-abroad-benchmark-2027',
  speakerDeckUrl:
    'https://speakerdeck.com/eduexpress2018/eduexpress-bangladesh-study-abroad-cost-scholarship-benchmark-2027-slideshare',
} as const;

export const OPEN_DATA_IDENTIFIERS = [
  OPEN_DATA_REPOSITORIES.zenodoDoiUrl,
  OPEN_DATA_REPOSITORIES.zenodoDoi,
  OPEN_DATA_REPOSITORIES.zenodoConceptDoiUrl,
  OPEN_DATA_REPOSITORIES.zenodoConceptDoi,
  OPEN_DATA_REPOSITORIES.figshareDoiUrl,
  OPEN_DATA_REPOSITORIES.figshareDoi,
  OPEN_DATA_REPOSITORIES.harvardDataverseDoiUrl,
  OPEN_DATA_REPOSITORIES.harvardDataverseDoi,
] as const;

export const OPEN_DATA_SAME_AS = [
  OPEN_DATA_REPOSITORIES.zenodoDoiUrl,
  OPEN_DATA_REPOSITORIES.zenodoConceptDoiUrl,
  OPEN_DATA_REPOSITORIES.zenodoRecordUrl,
  OPEN_DATA_REPOSITORIES.githubRepoUrl,
  OPEN_DATA_REPOSITORIES.kaggleUrl,
  OPEN_DATA_REPOSITORIES.figshareDoiUrl,
  OPEN_DATA_REPOSITORIES.figshareRecordUrl,
  OPEN_DATA_REPOSITORIES.harvardDataverseDoiUrl,
  OPEN_DATA_REPOSITORIES.huggingFaceUrl,
  OPEN_DATA_REPOSITORIES.speakerDeckUrl,
] as const;

export const OPEN_DATA_CSV_DOWNLOADS = {
  universities: {
    '@type': 'DataDownload',
    name: 'Verified Universities Catalog — China & Malaysia (CSV)',
    encodingFormat: 'text/csv',
    contentUrl: `${OPEN_DATA_REPOSITORIES.githubRawBase}/universities_verified.csv`,
  },
  programs: {
    '@type': 'DataDownload',
    name: 'Verified Degree & Language Programs (CSV)',
    encodingFormat: 'text/csv',
    contentUrl: `${OPEN_DATA_REPOSITORIES.githubRawBase}/programs_verified.csv`,
  },
  scholarships: {
    '@type': 'DataDownload',
    name: 'Verified University Scholarships & Funding Tracks (CSV)',
    encodingFormat: 'text/csv',
    contentUrl: `${OPEN_DATA_REPOSITORIES.githubRawBase}/scholarships_verified.csv`,
  },
  fees: {
    '@type': 'DataDownload',
    name: 'Itemized Non-Tuition University & Arrival Fees (CSV)',
    encodingFormat: 'text/csv',
    contentUrl: `${OPEN_DATA_REPOSITORIES.githubRawBase}/itemized_fees_verified.csv`,
  },
  globalDestinationsMatrix: {
    '@type': 'DataDownload',
    name: '32-Country Global Bangladesh Study Abroad Matrix (CSV)',
    encodingFormat: 'text/csv',
    contentUrl: `${OPEN_DATA_REPOSITORIES.githubRawBase}/destinations_matrix_32_countries.csv`,
  },
  countryScholarships: {
    '@type': 'DataDownload',
    name: '32-Country Bangladesh-Eligible Flagship Scholarships (CSV)',
    encodingFormat: 'text/csv',
    contentUrl: `${OPEN_DATA_REPOSITORIES.githubRawBase}/country_scholarships_verified.csv`,
  },
} as const;
