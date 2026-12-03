import { NextResponse } from "next/server";

type PostalApiRecord = {
  Status?: string;
  Message?: string;
  PostOffice?: Array<{
    Name?: string;
    District?: string;
    State?: string;
    Country?: string;
    Block?: string;
  }>;
};

type ZipFallback = {
  "post code"?: string;
  country?: string;
  places?: Array<{
    "place name"?: string;
    state?: string;
    "state abbreviation"?: string;
  }>;
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ pin: string }> },
) {
  const { pin } = await params;

  if (!/^\d{6}$/.test(pin)) {
    return NextResponse.json(
      { success: false, message: "Enter a valid 6-digit Indian PIN code." },
      { status: 400 },
    );
  }

  try {
    const response = await fetch(
      `https://api.postalpincode.in/pincode/${pin}`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) },
    );

    if (!response.ok) throw new Error(`Postal lookup returned HTTP ${response.status}`);

    const payload = (await response.json()) as PostalApiRecord[];
    const record = payload[0];
    const office = record?.PostOffice?.[0];

    if (record?.Status === "Success" && office) {
      return NextResponse.json({
        success: true,
        data: {
          city: office.District || office.Block || "",
          district: office.District || "",
          state: office.State || "",
          country: office.Country || "India",
          postOffice: office.Name || "",
        },
      }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
    }
  } catch (error) {
    console.warn("Primary Indian PIN lookup failed; trying fallback.", error);
  }

  try {
    const response = await fetch(
      `https://api.zippopotam.us/in/${pin}`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) },
    );

    if (!response.ok) {
      return NextResponse.json(
        { success: false, message: "We could not find this PIN code. Please check it or enter the location manually." },
        { status: response.status === 404 ? 404 : 503 },
      );
    }

    const payload = (await response.json()) as ZipFallback;
    const place = payload.places?.[0];

    if (!place) {
      return NextResponse.json(
        { success: false, message: "We could not find this PIN code. Please check it or enter the location manually." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        city: place["place name"] || "",
        district: "",
        state: place.state || "",
        country: payload.country || "India",
        postOffice: place["place name"] || "",
      },
    }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch (error) {
    console.error("Fallback Indian PIN lookup failed.", error);
    return NextResponse.json(
      { success: false, message: "PIN lookup is temporarily unavailable. Please enter your city and state manually." },
      { status: 503 },
    );
  }
}
