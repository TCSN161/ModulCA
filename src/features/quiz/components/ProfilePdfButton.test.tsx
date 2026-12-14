import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useQuizStore, type QuizProfile } from "../store";
import { ProfilePdfButton } from "./ProfilePdfButton";

const exportPdf = vi.hoisted(() => vi.fn());
vi.mock("next-intl", () => ({ useLocale: () => "ro" }));
vi.mock("../exportPdf", () => ({ exportQuizProfilePdf: exportPdf }));

describe("ProfilePdfButton", () => {
  beforeEach(() => {
    exportPdf.mockReset();
    useQuizStore.setState({ profile: { primaryStyle: "warm-organic" } as QuizProfile });
  });

  it("makes the PDF of the saved profile on click", async () => {
    render(<ProfilePdfButton />);
    expect(exportPdf).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(exportPdf).toHaveBeenCalledWith(expect.objectContaining({ primaryStyle: "warm-organic" }), "ro"));
    await screen.findByText("Descarcă PDF");
  });

  it("says so when it fails and can be tried again", async () => {
    exportPdf.mockImplementationOnce(() => { throw new Error("offline"); });
    render(<ProfilePdfButton />);
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("Nu a mers. Încearcă din nou")).toBeTruthy();
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(exportPdf).toHaveBeenCalledTimes(2));
  });
});
