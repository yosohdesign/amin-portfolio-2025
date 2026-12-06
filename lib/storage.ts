// Assets are served locally from /public. The old Supabase helper took a
// bucket and a transform; both are kept in the signature so callers stay
// unchanged, but only the path is used.
type Bucket = 'IMAGES' | 'VIDEOS' | 'LOGOS' | 'ANIMATIONS'

export function getPublicUrl(_bucket: Bucket, path: string, _transform?: string) {
  return '/' + path.split('/').map(encodeURIComponent).join('/')
}
