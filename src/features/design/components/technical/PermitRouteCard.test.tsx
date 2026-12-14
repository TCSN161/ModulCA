import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ro from "@/i18n/messages/ro.json";
import PermitRouteCard, { designAnnexDefaults } from "./PermitRouteCard";
import { useDesignStore, type ModuleConfig } from "../../store";
import type { RouteInputs } from "../../permits/route";

const mod = (moduleType: string, heightVariant?: "low"): ModuleConfig => ({
  row: 0, col: 0, moduleType, label: moduleType, layoutPreset: "", floorFinish: "oak", wallColor: "alabaster",
  furnitureOverrides: {}, wallConfigs: { north: "solid", south: "door", east: "solid", west: "solid" },
  ...(heightVariant ? { heightVariant } : {}),
});

const answers: Partial<RouteInputs> = {
  setting: "rural-intravilan", protectedZone: false, metropolitanZone: false, annexLightweight: true, attached: false,
};

function renderCard(inputs: Partial<RouteInputs> = answers, onChange: (n: Partial<RouteInputs>) => void = () => {}) {
  return render(
    <NextIntlClientProvider locale="ro" messages={ro}>
      <PermitRouteCard inputs={inputs} onChange={onChange} />
    </NextIntlClientProvider>,
  );
}

describe("5.12 designAnnexDefaults", () => {
  it("annex-only design → annex, its type and the module height", () => {
    expect(designAnnexDefaults([mod("workshop", "low")])).toEqual({ kind: "annex", annexType: "shed-workshop", annexHeightM: 2.5, variant: "low" });
    expect(designAnnexDefaults([mod("sauna")])).toMatchObject({ annexType: "sauna", annexHeightM: 3.3, variant: "standard" });
    expect(designAnnexDefaults([mod("sauna"), mod("gazebo")]).annexType).toBeUndefined();
  });
  it("a house design or an empty one gives nothing", () => {
    expect(designAnnexDefaults([mod("bedroom"), mod("sauna")])).toEqual({});
    expect(designAnnexDefaults([])).toEqual({});
  });
});

describe("5.12 PermitRouteCard with an annex design", () => {
  beforeEach(() => useDesignStore.setState({ modules: [mod("workshop", "low")] }));

  it("low workshop module, 9 m², light, rural → probably no formalities (art. 299 (2) c))", () => {
    renderCard();
    expect(screen.getByTestId("permit-route").textContent).toBe("Fără formalități");
    expect(screen.getByTestId("permit-route-card").textContent).toContain("art. 299 alin. (2) lit. c)");
  });

  it("standard module (3.30 m) → notification + note pointing to the low module", () => {
    useDesignStore.setState({ modules: [mod("workshop")] });
    renderCard();
    expect(screen.getByTestId("permit-route").textContent).toContain("Notificare");
    expect(screen.getByTestId("permit-route-card").textContent).toContain("modulul jos");
  });

  it("no answers yet → the likely route, with what it assumes and what to confirm", () => {
    renderCard({});
    expect(screen.getByTestId("permit-route").textContent).toBe("Probabil: Fără formalități");
    expect(screen.getByTestId("permit-route-assumed").textContent).toContain("într-un sat");
    expect(screen.getByTestId("permit-route-card").textContent).toContain("Ca să confirmați");
  });

  it("no answers, a use the research puts on notification → likely notification", () => {
    useDesignStore.setState({ modules: [mod("office", "low")] });
    renderCard({ kind: "annex", annexType: "garden-office" });
    expect(screen.getByTestId("permit-route").textContent).toMatch(/^Probabil: Notificare/);
  });

  it("a given answer wins over the assumption", () => {
    renderCard({ attached: true });
    expect(screen.getByTestId("permit-route").textContent).toContain("Autorizație");
  });

  it("a house with no answers gets no guess", () => {
    useDesignStore.setState({ modules: [mod("bedroom")] });
    renderCard({});
    expect(screen.getByTestId("permit-route").textContent).not.toContain("Probabil");
  });

  it("questions show the annex type (with coming-soon stubs), attached and commercial use", () => {
    let last: Partial<RouteInputs> = {};
    renderCard(answers, (n) => { last = n; });
    fireEvent.click(screen.getByRole("button", { name: /Răspundeți/ }));
    const type = screen.getByLabelText("Ce fel de anexă?") as HTMLSelectElement;
    expect(type.value).toBe("shed-workshop");
    expect(type.textContent).toContain("Garaj (în curând)");
    expect(screen.getByTestId("height-from-design").textContent).toContain("2.5");
    fireEvent.change(screen.getByLabelText("Lipită de casă (extindere)?"), { target: { value: "yes" } });
    expect(last.attached).toBe(true);
    fireEvent.change(screen.getByLabelText(/Folosință comercială/), { target: { value: "yes" } });
    expect(last.commercialUse).toBe(true);
  });

  it("attached sauna → AC as an extension", () => {
    useDesignStore.setState({ modules: [mod("sauna")] });
    renderCard({ ...answers, attached: true });
    expect(screen.getByTestId("permit-route").textContent).toContain("Autorizație de construire");
    expect(screen.getByTestId("permit-route-card").textContent).toContain("extindere");
  });
});

describe("5.13 PermitRouteCard fixed-roof question", () => {
  beforeEach(() => useDesignStore.setState({ modules: [mod("gazebo")] }));

  it("is asked only for a terrace / pergola, and a fixed roof drops F2", () => {
    let last: Partial<RouteInputs> = {};
    const { rerender } = renderCard({ ...answers, annexType: "sauna" });
    fireEvent.click(screen.getByRole("button", { name: /Răspundeți/ }));
    expect(screen.queryByLabelText(/Acoperiș fix/)).toBeNull();
    const pergola = { ...answers, annexType: "terrace-pergola" as const, setting: "urban" as const, fixedRoof: false };
    rerender(
      <NextIntlClientProvider locale="ro" messages={ro}>
        <PermitRouteCard inputs={pergola} onChange={(n) => { last = n; }} />
      </NextIntlClientProvider>,
    );
    expect(screen.getByTestId("permit-route").textContent).toBe("Fără formalități");
    fireEvent.change(screen.getByLabelText(/Acoperiș fix/), { target: { value: "yes" } });
    expect(last.fixedRoof).toBe(true);
  });
});

