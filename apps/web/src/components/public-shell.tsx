import { ReactNode } from "react";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export async function PublicShell({ children }: { children: ReactNode }) {
  return <>
    <SiteHeader/>
    {children}
    <SiteFooter/>
  </>;
}
