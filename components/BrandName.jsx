"use client";

import Link from "next/link";

const BrandName = ({ to = "/", ariaLabel = "Ramya Iyer — home", ...rest }) => (
  <Link href={to} className="brand-name" aria-label={ariaLabel} {...rest}>
    <span className="brand-name__given">Ramya</span>{" "}
    <span className="brand-name__family">Iyer</span>
  </Link>
);

export default BrandName;
