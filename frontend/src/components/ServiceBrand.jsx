import { Link } from 'react-router';
import { serviceBrand } from '../config/service';

export default function ServiceBrand({ to }) {
  const { name, icon: Icon } = serviceBrand;

  return (
    <Link className="site-brand" to={to}>
      <Icon size={22} aria-hidden="true" />
      {name}
    </Link>
  );
}
