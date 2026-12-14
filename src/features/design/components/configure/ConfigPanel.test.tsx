// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ro from "@/i18n/messages/ro.json";
import ConfigPanel from "./ConfigPanel";
import { useDesignStore, type ModuleConfig } from "../../store";

const bedroom: ModuleConfig = {
  row: 0, col: 0, moduleType: "bedroom", label: "Bedroom 1", layoutPreset: "rest",
  floorFinish: "oak", wallColor: "alabaster", furnitureOverrides: {},
  wallConfigs: { north: "solid", south: "door", east: "window", west: "window" },
};

describe("ConfigPanel preset list", () => {
  afterEach(cleanup);

  it("keeps a non-fitting preset listed, with its reason, after another one is picked", () => {
    useDesignStore.setState({ modules: [bedroom] });
    render(
      <NextIntlClientProvider locale="ro" messages={ro}>
        <ConfigPanel moduleRow={0} moduleCol={0} />
      </NextIntlClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /^Social/ }));
    expect(useDesignStore.getState().modules[0].layoutPreset).not.toBe("rest");

    const rest = screen.getByRole("button", { name: /Rest \(Default\)/ });
    expect(rest.textContent).toContain("perete plin");
    expect(rest.textContent).toMatch(/est|vest/);

    fireEvent.click(rest);
    expect(useDesignStore.getState().modules[0].layoutPreset).toBe("rest");
  });
});
