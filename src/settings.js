/**
 * Everything you may want to tweak lives in this one object.
 */
export const SETTINGS = {
  passingPercent: 75, // 75% correct to pass
  /**
   * License types. `exams` lists the exam groups (the `exam` field in manifest.json)
   * offered for each type. The written exam is shared by the codes in a group
   * (A and A1 together, B, B1 and B2 together). Set `available: true` and fill in
   * `exams` once the Professional question data exists.
   */
  licenseTypes: [
    { id: 'non-pro', name: 'Non-Professional', short: 'Non-Pro', text: 'Private driving, not for hire.', available: true, exams: ['A', 'B'] },
    { id: 'pro', name: 'Professional', short: 'Pro', text: 'Driving as a job, for hire.', available: false, exams: [] },
  ],
  dataFolder: 'data/', // relative to index.html (see public/data)
  storagePrefix: 'arangkada.v1.',
};
