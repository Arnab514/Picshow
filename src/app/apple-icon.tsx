import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 42,
          background: "#2e4639",
        }}
      >
        <svg width="112" height="112" viewBox="0 0 192 192" fill="none">
          <circle cx="96" cy="96" r="52" stroke="#f8f7f2" strokeWidth="5" />
          <path
            d="M92 80c-12-19-33-13-33 3 0 15 37 40 37 40s37-25 37-40c0-16-21-22-33-3-3 5-5 9-5 9s-1-4-3-9Z"
            stroke="#f8f7f2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="5"
          />
        </svg>
      </div>
    ),
    size,
  );
}
