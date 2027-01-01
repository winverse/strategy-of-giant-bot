import { titled, uiFrom } from '@/lib/page';
import { privacy } from '@/lib/privacy';

export const generateMetadata = titled('privacy', '/privacy');

export default async function Page(props: PageProps<'/[lang]/privacy'>) {
  const { t, lang } = await uiFrom(props);
  // Set where the site runs, so the address stays out of the code
  const contact = process.env.CONTACT_EMAIL;

  return (
    <section className="panel policy">
      <h1 className="h2">{t('privacy')}</h1>
      {privacy[lang].map(({ title, rows }) => (
        <section key={title}>
          <h2 className="b">{title}</h2>
          <dl>
            {rows.map(([name, text]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {contact && (
        <section>
          <h2 className="b">{t('contact')}</h2>
          <a href={`mailto:${contact}`}>{contact}</a>
        </section>
      )}
    </section>
  );
}
