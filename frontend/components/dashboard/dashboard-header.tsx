import Image from "next/image"

export function DashboardHeader() {
  return (
    <div className="flex items-center gap-4 border-b border-[#e2d8f0] bg-[#f8f5ff] px-6 py-5">
      <div className="flex items-center gap-3">
        <Image
          src="/logo.png"
          alt="Dorra Logo"
          width={48}
          height={48}
          className="h-12 w-12 rounded-xl object-cover"
          priority
        />
        <div>
          <h1 className="text-2xl font-bold text-foreground">لوحة التحكم</h1>
          <p className="text-sm opacity-85">
            التنقل الهرمي: التبويبات الرئيسية → التبويبات الفرعية → النماذج والجداول
          </p>
        </div>
      </div>
    </div>
  )
}


