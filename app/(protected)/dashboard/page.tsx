// =============================================================
// app/(protected)/dashboard/page.tsx – Dashboard im FCH-Design
// =============================================================

import { auth } from "@/auth";

export default async function DashboardSeite() {
  const session = await auth();

  return (
    <div>
      {/* Seitenheader */}
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-wide text-[#2D3A3B] uppercase">
          Dashboard
        </h1>
        <p className="text-gray-500 mt-1 text-sm">
          Willkommen zurück,{" "}
          <span className="text-[#88BF72] font-medium">{session?.user.vorname}</span>
          {session?.user.istAdmin && (
            <span className="ml-2 text-xs bg-[#2D3A3B] text-white px-2 py-0.5 rounded-full">
              Admin
            </span>
          )}
        </p>
      </div>

      {/* Platzhalter-Karte */}
      <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
        <div className="w-12 h-12 bg-[#88BF72]/10 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="text-2xl">📊</span>
        </div>
        <p className="text-gray-500">
          Dashboard wird hier aufgebaut...
        </p>
      </div>
    </div>
  );
}
