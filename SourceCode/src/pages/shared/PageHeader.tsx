import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, action }: PageHeaderProps) {
  return (
    <header className="mb-8 flex flex-col justify-between gap-5 border-b border-[#DDE2DA] pb-7 md:flex-row md:items-end">
      <div className="max-w-3xl">
        {eyebrow && <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-[#738078] uppercase">{eyebrow}</p>}
        <h1 className="text-3xl font-semibold tracking-[-0.035em] text-[#20322D] md:text-[2.5rem]">{title}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#66736C] md:text-[15px]">{description}</p>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
