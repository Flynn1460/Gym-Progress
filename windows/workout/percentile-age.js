/* Age adjustment data for percentile scoring, taken from the bench-press-percentile mini app (data.json: byAge, youthMultipliers).
   Age only ever acts as a scale factor, and the same adjustment is used for every exercise. */
(function (root) {
'use strict';
const data = {"byAge": [{"age": 20, "v": [47.2, 68, 93.9, 123.8, 156]}, {"age": 30, "v": [48.5, 69.9, 96.2, 127, 160.1]}, {"age": 40, "v": [48.5, 69.9, 96.2, 127, 160.1]}, {"age": 50, "v": [43.1, 61.7, 85.3, 112.5, 142]}, {"age": 55, "v": [40, 57, 79, 104, 131]}], "youthMultipliers": [[14, 1.23], [15, 1.173], [16, 1.1126], [17, 1.089]]};
if (typeof module !== 'undefined') module.exports = data;
root.PCT_AGE = data;
})(typeof window !== 'undefined' ? window : globalThis);
