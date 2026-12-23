import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import CTCCalculator from "../components/CTCCalculator";

function renderWithProviders() {
  return render(
    <MantineProvider>
      <CTCCalculator />
    </MantineProvider>,
  );
}

describe("CTCCalculator", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the title and description", () => {
    renderWithProviders();
    expect(
      screen.getByText("Child tax credit calculator"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The Child Tax Credit provides/),
    ).toBeInTheDocument();
  });

  it("gives the credit's current amounts", () => {
    renderWithProviders();
    expect(
      screen.getByText(/up to \$2,200 per qualifying child in 2026, or \$2,300 in 2027/),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/\$1,000 beginning in 2026/),
    ).not.toBeInTheDocument();
  });

  it("says what was wrong before, with a date and an example", () => {
    renderWithProviders();
    const correction = screen.getByText(/This calculator used to show too much/);
    // Both dates are the day the fix goes live.
    const [, liveDate] =
      correction.textContent?.match(/^Correction, ([A-Z][a-z]+ \d{1,2}, 202\d):/) ??
      [];
    expect(liveDate).toBeDefined();
    expect(correction).toHaveTextContent(
      "It showed $4,400 for a married couple with two children and $32,000 of wages in 2026; the right amount is $3,400.",
    );
    expect(correction).toHaveTextContent(
      `If you used this calculator on or before ${liveDate}, please enter your details again.`,
    );
  });

  it("renders all input fields", () => {
    renderWithProviders();
    expect(screen.getByLabelText("Year")).toHaveValue("2026");
    expect(screen.getByLabelText("I'm married")).toBeInTheDocument();
    expect(screen.getByLabelText("Number of children")).toBeInTheDocument();
    expect(screen.getByLabelText("Age of child 1")).toBeInTheDocument();
  });

  it("renders the calculate button", () => {
    renderWithProviders();
    expect(
      screen.getByRole("button", { name: /calculate my ctc/i }),
    ).toBeInTheDocument();
  });

  it("renders the assumptions section", () => {
    renderWithProviders();
    expect(screen.getByText("Assumptions")).toBeInTheDocument();
    expect(
      screen.getByText(/standard deduction/),
    ).toBeInTheDocument();
  });

  it("displays CTC result after successful calculation", async () => {
    const mockResponse = { ctc: 2000, year: 2024 };
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(mockResponse),
    } as Response);

    renderWithProviders();
    fireEvent.click(
      screen.getByRole("button", { name: /calculate my ctc/i }),
    );

    await waitFor(() => {
      expect(screen.getByText(/\$2,000/)).toBeInTheDocument();
    });
  });

  it("says that the credit is $0 when CTC is 0", async () => {
    const mockResponse = { ctc: 0, year: 2024 };
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(mockResponse),
    } as Response);

    renderWithProviders();
    fireEvent.click(
      screen.getByRole("button", { name: /calculate my ctc/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(/your child tax credit would be \$0/),
      ).toBeInTheDocument();
    });
  });

  it("displays error on API failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 500,
    } as Response);

    renderWithProviders();
    fireEvent.click(
      screen.getByRole("button", { name: /calculate my ctc/i }),
    );

    await waitFor(() => {
      expect(screen.getByText(/API error: 500/)).toBeInTheDocument();
    });
  });

  it("renders learn more link", () => {
    renderWithProviders();
    const link = screen.getByText("Learn more about the Child Tax Credit");
    expect(link).toHaveAttribute(
      "href",
      "https://policyengine.org/us/research/the-child-tax-credit-in-2023",
    );
  });
});
