import { useState } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ro from "@/i18n/messages/ro.json";
import PermitRouteCard from "@/features/design/components/technical/PermitRouteCard";
import type { RouteInputs } from "@/features/design/permits/route";
import { useDesignStore, type ModuleConfig } from "@/features/design/store";

/** 6.05 — "permit route checked" = the visitor answered and got a route. */

const workshop: ModuleConfig = {
  row: 0, col: 0, moduleType: "workshop", label: "workshop", layoutPreset: "", floorFinish: "oak", wallColor: "alabaster",
  furnitureOverrides: {}, wallConfigs: { north: "solid", south: "door", east: "solid", west: "solid" }, heightVariant: "low",
};
const almost: Partial<RouteInputs> = { protectedZone: false, metropolitanZone: false, annexLightweight: true, attached: false };

function Card({ start }: { start: Partial<RouteInputs> }) {
  const [inputs, setInputs] = useState(start);
  return (
    <NextIntlClientProvider locale="ro" messages={ro}>
      <PermitRouteCard inputs={inputs} onChange={setInputs} />
    </NextIntlClientProvider>
  );
}

const send = vi.fn(async () => new Response(null, { status: 204 }));
const bodies = () => (send.mock.calls as unknown as [string, RequestInit][]).map((c) => c[1].body);

beforeEach(() => {
  send.mockClear();
  vi.stubGlobal("fetch", send);
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("modulca-analytics-consent", "granted");
  useDesignStore.setState({ modules: [workshop] });
});

const answerSetting = () => {
  fireEvent.click(screen.getAllByRole("button")[0]);
  fireEvent.change(screen.getByLabelText(ro.permitRoute.fields.setting, { selector: "select" }), { target: { value: "rural-intravilan" } });
};

it("counts once, when an answer gives a route", () => {
  render(<Card start={almost} />);
  expect(send).not.toHaveBeenCalled();
  answerSetting();
  expect(screen.getByTestId("permit-route").textContent).toBe("Fără formalități");
  expect(bodies()).toEqual(['{"event":"permit_checked"}']);
});

it("does not count opening a project that already has a route", () => {
  render(<Card start={{ ...almost, setting: "rural-intravilan" }} />);
  expect(screen.getByTestId("permit-route").textContent).toBe("Fără formalități");
  expect(send).not.toHaveBeenCalled();
});

it("does not count without consent", () => {
  localStorage.setItem("modulca-analytics-consent", "denied");
  render(<Card start={almost} />);
  answerSetting();
  expect(send).not.toHaveBeenCalled();
});
