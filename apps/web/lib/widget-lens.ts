import type { ModelLabel } from "@metobe/contracts/chat";
import type { MetricResult } from "@metobe/contracts/metrics";

import type { AnswerBlock } from "./answer-work";
import { chartView } from "./chart-data";
import type { ChartView } from "./chart-data";
import { metricsView } from "./metrics-data";
import type { MetricsView } from "./metrics-data";
import { hideText } from "./model-view";
import { tableView } from "./table-data";
import type { TableView } from "./table-data";

// The widgets of an answer as the model had them (PII-GUARD-PLAN З5): the server builds a table, a chart or figures
// from a tool's full result, with the real values, and the model wrote their titles with labels the guard turned back.
// While the shield is on, each value the record hid stands as its label there too — only the words a person reads,
// never a kind, an id or a number.

type Hide = (text: string) => string;

/** A table's title and column headers; its cells show chips of their own (answer-table.tsx). */
export const hideTableHead = (
  view: TableView,
  labels: ModelLabel[]
): TableView => {
  const hide: Hide = (text) => hideText(text, labels);
  return {
    ...view,
    columns: view.columns.map((c) => ({ ...c, label: hide(c.label) })),
    title: hide(view.title),
  };
};

export const hideChart = (view: ChartView, labels: ModelLabel[]): ChartView => {
  const hide: Hide = (text) => hideText(text, labels);
  return {
    ...view,
    points: view.points.map((p) =>
      typeof p.x === "string" ? { ...p, x: hide(p.x) } : p
    ),
    series: view.series.map((s) => ({ ...s, label: hide(s.label) })),
    title: hide(view.title),
    x: { ...view.x, label: hide(view.x.label) },
  };
};

const named = <T extends { name?: string }>(
  list: T[] | undefined,
  hide: Hide
) =>
  list?.map((item) =>
    item.name === undefined ? item : { ...item, name: hide(item.name) }
  );

const hideMetric = (m: MetricResult, hide: Hide): MetricResult => ({
  ...m,
  field: m.field === undefined ? undefined : hide(m.field),
  items: named(m.items, hide),
  label: hide(m.label),
  movers: named(m.movers, hide),
  names: m.names?.map(hide),
  outliers: named(m.outliers, hide),
  pareto: named(m.pareto, hide),
  parts: named(m.parts, hide),
});

export const hideMetrics = (
  view: MetricsView,
  labels: ModelLabel[]
): MetricsView => {
  const hide: Hide = (text) => hideText(text, labels);
  return {
    ...view,
    items: view.items.map((m) => hideMetric(m, hide)),
    title: hide(view.title),
  };
};

const metricTexts = (m: MetricResult) => [
  m.label,
  m.field ?? "",
  ...(m.names ?? []),
  ...[m.items, m.movers, m.outliers, m.pareto, m.parts].flatMap((list) =>
    (list ?? []).map((item) => item.name ?? "")
  ),
];

/** The words a person reads in an answer's widgets: what may hold a value the model had as a label. */
export const widgetTexts = (blocks: AnswerBlock[]): string[] =>
  blocks.flatMap((b) => {
    if (b.kind === "table") {
      const view = tableView(b.part);
      return [
        view.title,
        ...view.columns.map((c) => c.label),
        ...view.rows.flatMap((r) =>
          r.cells.filter((c): c is string => typeof c === "string")
        ),
      ];
    }
    if (b.kind === "chart") {
      const view = chartView(b.part);
      return [
        view.title,
        view.x.label,
        ...view.series.map((s) => s.label),
        ...view.points.flatMap((p) => (typeof p.x === "string" ? [p.x] : [])),
      ];
    }
    if (b.kind === "metrics") {
      const view = metricsView(b.part);
      return [view.title, ...view.items.flatMap(metricTexts)];
    }
    return [];
  });
