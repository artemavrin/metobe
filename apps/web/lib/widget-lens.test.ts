import type { ModelLabel } from "@metobe/contracts/chat";
import { describe, expect, it } from "vitest";

import type { AnswerBlock, ChartPart } from "./answer-work";
import { chartView } from "./chart-data";
import { hideChart, widgetTexts } from "./widget-lens";

const labels: ModelLabel[] = [
  { label: "[[PERSON_3c02cb]]", type: "PERSON", value: "Мария Иванова" },
];

const part = {
  input: {
    from: { ref: "r1", x: "Менеджер" },
    kind: "bar",
    series: [{ field: "Сумма", label: "Сумма" }],
    title: "Продажи: Мария Иванова и отдел",
    x: { label: "Менеджер", type: "category" },
  },
  output: {
    data: [
      ["Мария Иванова", 20],
      ["Сотрудники ЦО", 11],
    ],
    points: 2,
  },
  state: "output-available",
  toolCallId: "c1",
  type: "tool-show_chart",
} as unknown as ChartPart;

describe("a widget as the model had its values", () => {
  it("puts the labels into a chart's title and categories, not its numbers", () => {
    const view = hideChart(chartView(part), labels);
    expect(view.title).toBe("Продажи: [[PERSON_3c02cb]] и отдел");
    expect(view.points.map((p) => p.x)).toEqual([
      "[[PERSON_3c02cb]]",
      "Сотрудники ЦО",
    ]);
    expect(view.points[0]?.s0).toBe(20);
  });

  it("finds the words a person reads in a chart", () => {
    const blocks: AnswerBlock[] = [{ key: "c1", kind: "chart", part }];
    expect(widgetTexts(blocks)).toContain("Мария Иванова");
  });
});
