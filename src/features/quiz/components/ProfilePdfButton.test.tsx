import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useQuizStore, type QuizProfile } from "../store";
import { ProfilePdfButton } from "./ProfilePdfButton";

const exportPdf = vi.hoisted(() => vi.fn());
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
    await waitFor(() => expect(exportPdf).toHaveBeenCalledWith(expect.objectContaining({ primaryStyle: "warm-organic" })));
    await screen.findByText("Download PDF");
  });

  it("says so when it fails and can be tried again", async () => {
    exportPdf.mockImplementationOnce(() => { throw new Error("offline"); });
    render(<ProfilePdfButton />);
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("Download failed. Try again")).toBeTruthy();
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(exportPdf).toHaveBeenCalledTimes(2));
  });
});
