import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json();

  if (!body.name || !body.email || !body.password) {
    return NextResponse.json({ detail: "Name, email and password are required" }, { status: 400 });
  }

  return NextResponse.json({
    message: "Profile created",
    user: {
      name: body.name,
      email: body.email,
      contactNumber: body.contactNumber,
      linkedApps: []
    }
  });
}
