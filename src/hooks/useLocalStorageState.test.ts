import { describe, expect, it, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { clearStoredData, useLocalStorageState } from "./useLocalStorageState";

describe("useLocalStorageState", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("falls back to the initial value when nothing is stored", () => {
    const { result } = renderHook(() => useLocalStorageState("test-key", 42));
    expect(result.current[0]).toBe(42);
  });

  it("persists and rehydrates a value across hook instances", () => {
    const { result, unmount } = renderHook(() => useLocalStorageState("test-key", 0));
    act(() => result.current[1](99));
    unmount();

    const { result: second } = renderHook(() => useLocalStorageState("test-key", 0));
    expect(second.current[0]).toBe(99);
  });

  it("discards corrupted storage content when a shape guard is provided", () => {
    window.localStorage.setItem("payoffpath:test-key", JSON.stringify({ not: "an array" }));
    const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

    const { result } = renderHook(() => useLocalStorageState<string[]>("test-key", ["fallback"], isStringArray));
    expect(result.current[0]).toEqual(["fallback"]);
  });

  it("trusts storage content that passes the shape guard", () => {
    window.localStorage.setItem("payoffpath:test-key", JSON.stringify(["a", "b"]));
    const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

    const { result } = renderHook(() => useLocalStorageState<string[]>("test-key", [], isStringArray));
    expect(result.current[0]).toEqual(["a", "b"]);
  });

  it("falls back safely when stored content is not valid JSON", () => {
    window.localStorage.setItem("payoffpath:test-key", "{not valid json");
    const { result } = renderHook(() => useLocalStorageState("test-key", "fallback"));
    expect(result.current[0]).toBe("fallback");
  });

  it("does not write the untouched default to storage", () => {
    renderHook(() => useLocalStorageState("test-key", 42));
    expect(window.localStorage.getItem("payoffpath:test-key")).toBeNull();
  });

  it("removes corrupted content instead of leaving it in storage", () => {
    window.localStorage.setItem("payoffpath:test-key", "{not valid json");
    renderHook(() => useLocalStorageState("test-key", "fallback"));
    expect(window.localStorage.getItem("payoffpath:test-key")).toBeNull();
  });
});

describe("clearStoredData", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("removes every payoffpath key and leaves other keys alone", () => {
    window.localStorage.setItem("payoffpath:debts", "[]");
    window.localStorage.setItem("payoffpath:agreement", "null");
    window.localStorage.setItem("payoffpath:someOldKey", "1");
    window.localStorage.setItem("other-app:setting", "keep");

    expect(clearStoredData()).toBe(3);
    expect(Object.keys(window.localStorage).filter((k) => k.startsWith("payoffpath:"))).toEqual([]);
    expect(window.localStorage.getItem("other-app:setting")).toBe("keep");
  });
});
