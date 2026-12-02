/**
 * @module utils/form-data
 * @description Pure helpers for the data a sheet's form submits.
 */

/**
 * The form's data with a blank name replaced by the stored one. Core validates a sheet's submission after
 * `_processFormData` and refuses a blank name on an Actor or Item, which fails that edit and every later one on the
 * sheet, so the sheets keep the stored name instead (#266, #270).
 * @param {object} data - The processed form data, a trust boundary
 * @param {string} storedName - The document's name as stored
 * @returns {object} The data, with `name` restored when the form sent a blank one
 */
export function buildSubmitData(data, storedName) {
  if (!("name" in data) || String(data.name ?? "").trim()) {
    return data;
  }
  return { ...data, name: storedName };
}
