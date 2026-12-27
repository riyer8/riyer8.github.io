import { Link } from "react-router";

const BrandName = ({ to = "/", ...rest }) => (
  <Link to={to} className="brand-name" aria-label="Ramya Iyer — home" {...rest}>
    <span className="brand-name__given">Ramya</span>{" "}
    <span className="brand-name__family">Iyer</span>
  </Link>
);

export default BrandName;
