/** The sender must be signed (DKIM) by its own domain or pass DMARC, according to Gmail. */
function isAuthenticSender(from, authenticationResults) {
  const domain = from.split('@').pop().toLowerCase();
  const labelsToKeep = /\.(com|net|org)\.\w\w$/.test(domain) ? 3 : 2;
  const organization = domain.split('.').slice(-labelsToKeep).join('.');
  const isFromOrganization = (signer) => signer === organization || signer.endsWith(`.${organization}`);
  return authenticationResults
    .map((header) => header.toLowerCase())
    .filter((header) => /^\s*mx\.google\.com;/.test(header))
    .some((header) => {
      if (header.includes('dmarc=pass')) return true;
      return [...header.matchAll(/dkim=pass[^;]*header\.[id]=@?([\w.-]+)/g)].some(([, signer]) => isFromOrganization(signer));
    });
}
