import { ImageResponse } from "next/og";
import { type NextRequest, NextResponse } from "next/server";

// Generate Open Graph image for bookmarks (3:2 aspect ratio per Mini App spec)
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const _url = searchParams.get("url") || "";
  const comment = searchParams.get("comment") || "";
  const _tags = searchParams.get("tags") || "";

  return new ImageResponse(
    (
      <div
        style={{
          fontSize: 32,
          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          padding: "40px",
          color: "white",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "20px",
            maxWidth: "800px",
            textAlign: "center",
          }}
        >
          {/* yo! Logo */}
          <div style={{ fontSize: 72, fontWeight: "bold", marginBottom: "20px" }}>
            [yo!] 📚
          </div>

          {/* Bookmark label */}
          <div style={{ fontSize: 28, opacity: 0.9, marginBottom: "10px" }}>
            Bookmarked
          </div>

          {/* Comment if provided */}
          {comment && (
            <div
              _style={{
                fontSize: 24,
                opacity: 0.95,
                maxWidth: "90%",
                marginBottom: "20px",
                fontStyle: "italic",
              }}
            >
              "{comment}"
            </div>
          )}

          {/* Tags */}
          {tags && (
            <div
              style={{
                display: "flex",
                gap: "10px",
                flexWrap: "wrap",
                justifyContent: "center",
                marginBottom: "20px",
              }}
            >
              {tags.split(",").map((_tag, i) => (
                <span
                  key={i}
                  style={{
                    background: "rgba(255,255,255,0.2)",
                    padding: "6px 12px",
                    borderRadius: "16px",
                    fontSize: 18,
                  }}
                >
                  #{tag.trim()}
                </span>
              ))}
            </div>
          )}

          {/* URL at bottom */}
          <div
            style={{
              fontSize: 18,
              opacity: 0.7,
              marginTop: "auto",
              wordBreak: "break-all",
              maxWidth: "90%",
            }}
          >
            {url}
          </div>
        </div>
      </div>
    ),
    {
      width: 900, // 3:2 aspect ratio per Mini App spec
      height: 600, // Minimum 600x400, we're using 900x600
    },
  );
}

// Handle Mini App embed metadata
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Return Mini App embed metadata
    return NextResponse.json({
      version: "1", // Required version string
      image: {
        url: `${process.env.NEXT_PUBLIC_URL || "https://yo.box"}/api/frame?${new URLSearchParams(body).toString()}`,
        aspectRatio: "3:2",
      },
      buttons: [
        {
          title: "View in yo!",
          action: {
            type: "launch_miniapp",
            url: `${process.env.NEXT_PUBLIC_URL || "https://yo.box"}/p/${body.username || "user"}`,
            name: "yo! - Bookmarks",
            splashBackgroundColor: "#667eea",
          },
        },
      ],
    });
  } catch (error) {
    console.error("Error generating embed metadata:", error);
    return NextResponse.json(
      { error: "Failed to generate metadata" },
      { status: 500 }
    );
  }
}