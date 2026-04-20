import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json();

  if (!body.email || !body.password) {
    return NextResponse.json({ detail: "Email and password are required" }, { status: 400 });
  }

  return NextResponse.json({
    message: "Logged in",
    user: {
      name: body.email.split("@")[0],
      email: body.email,
      contactNumber: "",
      linkedApps: []
    }
  });
}
