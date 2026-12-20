/**
 * Internal ECharts runtime entry (`lib/echarts.js`).
 * echarts-gl and echarts-stat register against this module, not the package root re-export.
 */
declare module 'echarts/lib/echarts' {
  import echarts = require('echarts');
  export = echarts;
}
