import type { Lang } from '@/lib/ui';

// What the site keeps about a reader. Change it together with the tables
// (apps/server/prisma/schema.prisma) and the cookies (user.ts, actions.ts)
type Section = { title: string; rows: (readonly [string, string])[] };

export const privacy: Record<Lang, Section[]> = {
  ko: [
    {
      title: '저장하는 정보',
      rows: [
        ['구글 계정', '계정 ID, 이메일 주소, 이름'],
        ['관심 목록', '하트를 누른 전략과 ETF, 저장한 시각'],
        ['로그인 상태', '로그인을 유지하는 세션 ID와 만료 시각'],
      ],
    },
    {
      title: '쓰는 곳',
      rows: [
        [
          '로그인',
          '어떤 구글 계정으로 로그인했는지 확인하고, 내 계정 화면에 이름과 이메일을 보여 줘요',
        ],
        [
          '관심 목록',
          '같은 구글 계정으로 로그인하면 다른 기기에서도 같은 목록을 보여 줘요',
        ],
        ['그 밖의 용도', '광고나 이용 분석에 쓰지 않고, 팔지 않아요'],
      ],
    },
    {
      title: '보관 기간',
      rows: [
        ['계정과 관심 목록', '이 사이트의 계정을 삭제할 때까지'],
        ['로그인 상태', '최대 30일, 로그아웃하면 바로 지워져요'],
      ],
    },
    {
      title: '쿠키',
      rows: [
        ['로그인', '로그인을 유지해요. 최대 30일'],
        ['로그인 진행', '구글 로그인을 처리하는 동안만 써요. 최대 10분'],
        ['화면 설정', '언어, 등락 색상, 리밸런싱 기준을 기억해요. 최대 1년'],
        [
          '쿠키 관리',
          '브라우저 설정에서 막거나 지울 수 있어요. 로그인이 풀릴 수 있어요',
        ],
      ],
    },
    {
      title: '함께 쓰는 서비스',
      rows: [
        ['Google', '구글 로그인 화면에서는 구글의 개인정보처리방침이 적용돼요'],
        [
          'AI 한마디',
          'Gemini와 Claude에는 시장 수치만 보내요. 계정 정보와 관심 목록은 보내지 않아요',
        ],
      ],
    },
    {
      title: '내 정보 관리',
      rows: [
        [
          '보기',
          '내 계정에서 이름과 이메일을, 관심 목록에서 저장한 전략과 ETF를 볼 수 있어요',
        ],
        [
          '삭제',
          '내 계정에서 이 사이트의 계정을 삭제하면 계정 정보와 관심 목록이 바로 지워져요',
        ],
      ],
    },
  ],
  en: [
    {
      title: 'What we store',
      rows: [
        ['Google account', 'Account ID, email address, and name'],
        ['Watchlist', 'Strategies and ETFs you added, and when you added them'],
        ['Sign-in', 'Your session ID, and when it expires'],
      ],
    },
    {
      title: 'How we use it',
      rows: [
        [
          'Sign-in',
          'To identify the Google account you signed in with and show your name and email on the Account page',
        ],
        [
          'Watchlist',
          'To show the same list on every device where you sign in with the same Google account',
        ],
        [
          'Other uses',
          'We do not use it for ads or analytics, and we do not sell it',
        ],
      ],
    },
    {
      title: 'How long we keep it',
      rows: [
        ['Account and watchlist', 'Until you delete your account on this site'],
        ['Sign-in', 'Up to 30 days, deleted as soon as you sign out'],
      ],
    },
    {
      title: 'Cookies',
      rows: [
        ['Sign-in', 'Keeps you signed in, for up to 30 days'],
        ['Signing in', 'Used only during Google sign-in, for up to 10 minutes'],
        [
          'Preferences',
          'Remembers your language, colors for gains and losses, and rebalancing preferences for up to 1 year',
        ],
        [
          'Managing cookies',
          'Block or clear them in your browser settings. This may sign you out',
        ],
      ],
    },
    {
      title: 'Third-party services',
      rows: [
        [
          'Google',
          'Google’s privacy policy applies on the Google sign-in page',
        ],
        [
          'AI takes',
          'We send Gemini and Claude only market figures. We do not send your account details or watchlist',
        ],
      ],
    },
    {
      title: 'Your data',
      rows: [
        [
          'View',
          'See your name and email in Account, and your saved strategies and ETFs in Watchlist',
        ],
        [
          'Delete',
          'Delete your account on this site in Account. Your account details and watchlist are erased right away',
        ],
      ],
    },
  ],
};
