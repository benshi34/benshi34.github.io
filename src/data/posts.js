import PhdApplicationProcess, {
  meta as phdApplicationMeta,
} from '../posts/phd-application-process';
import ImpersonaEnv, { meta as impersonaEnvMeta } from '../posts/impersona-env';
import Homecoming, { meta as homecomingMeta } from '../posts/homecoming';
import TemporalUserModels, {
  meta as temporalUserModelsMeta,
} from '../posts/temporal-user-models';

// To add a new post:
// 1. Create src/posts/your-slug.js exporting `meta` + a default component
// 2. Import it here and add an entry below
// 3. Optional: add a little animated scene for the blog list card in
//    src/components/PostArt.js
const posts = [
  { ...temporalUserModelsMeta, Component: TemporalUserModels },
  { ...homecomingMeta, Component: Homecoming },
  { ...impersonaEnvMeta, Component: ImpersonaEnv },
  { ...phdApplicationMeta, Component: PhdApplicationProcess },
];

export const getPostBySlug = (slug) => posts.find((p) => p.slug === slug);

export default posts;
