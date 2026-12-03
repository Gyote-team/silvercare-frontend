// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SocialButtons } from "./SocialButtons";

afterEach(cleanup);

describe("SocialButtons", () => {
  it("connects configured Naver and Google providers to their own authorization routes", () => {
    render(<SocialButtons naverReady googleReady />);
    expect(screen.getByRole("link", { name: "네이버로 로그인" }).getAttribute("href")).toBe("/oauth2/authorization/naver");
    expect(screen.getByRole("link", { name: "Google로 로그인" }).getAttribute("href")).toBe("/oauth2/authorization/google");
  });
  it("does not navigate to providers without server credentials", () => {
    const soon = vi.fn();
    render(<SocialButtons onSoon={soon} />);
    fireEvent.click(screen.getByRole("button", { name: "네이버로 로그인" }));
    expect(soon).toHaveBeenCalledWith("네이버");
    expect(screen.queryByRole("link", { name: "네이버로 로그인" })).toBeNull();
  });
  it("blocks repeat provider navigation while connecting", () => {
    const onBusy = vi.fn();
    render(<SocialButtons googleReady busy onBusy={onBusy} />);
    const link = screen.getByRole("link", { name: "Google로 로그인" });
    expect(fireEvent.click(link)).toBe(false);
    expect(onBusy).not.toHaveBeenCalled();
  });
});
