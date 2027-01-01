import { describe, expect, it } from 'bun:test';
import { nameOf, positionsOf, tradesOf } from '#investor/filings';

const row = (
  cusip: string,
  shares: number,
  value: number,
  more = '',
  type = 'SH',
) =>
  `<ns1:infoTable><ns1:nameOfIssuer>A&amp;B INC</ns1:nameOfIssuer><ns1:titleOfClass>COM</ns1:titleOfClass><ns1:cusip>${cusip}</ns1:cusip><ns1:value>${value}</ns1:value><ns1:shrsOrPrnAmt><ns1:sshPrnamt>${shares}</ns1:sshPrnamt><ns1:sshPrnamtType>${type}</ns1:sshPrnamtType></ns1:shrsOrPrnAmt>${more}</ns1:infoTable>`;
const held = (cusip: string, shares: number, price: number) => ({
  cusip,
  name: cusip,
  shares,
  value: shares * price,
});

describe('13F 공시', () => {
  it('같은 종목의 줄은 더하고 옵션과 채권은 뺀다', () => {
    const xml = `<t>${row('1', 10, 100)}${row('1', 5, 50)}${row('1', 99, 990, '<ns1:putCall>Put</ns1:putCall>')}${row('2', 7, 70, '', 'PRN')}</t>`;
    expect(positionsOf(xml)).toEqual([
      { cusip: '1', name: 'A&B', shares: 15, value: 150 },
    ]);
  });

  it('읽은 종목이 없으면 다 판 것으로 보지 않고 실패한다', () => {
    expect(() => positionsOf('<html></html>')).toThrow();
  });

  it('회사 이름에서 꼬리를 떼고, 펀드는 자기 이름을 붙인다', () => {
    expect(nameOf('APPLE INC', 'COM')).toBe('Apple');
    expect(nameOf('OCCIDENTAL PETE CORP DEL', 'COM')).toBe('Occidental Pete');
    expect(nameOf('ISHARES TR', 'CORE S&P500 ETF')).toBe(
      'iShares Core S&P500 ETF',
    );
  });

  it('값이 아니라 수량의 변화로 가장 많이 사고판 것을 고른다', () => {
    // C only rose in price
    const before = [held('A', 100, 10), held('B', 50, 10), held('C', 50, 10)];
    const now = [held('A', 40, 10), held('C', 50, 20), held('D', 20, 10)];
    expect(tradesOf(before, now)).toEqual({
      net: -45,
      bought: { name: 'D', isWhole: true },
      sold: { name: 'A', isWhole: false },
    });
  });

  it('주식분할은 산 것이 아니다', () => {
    const { net, bought, sold } = tradesOf(
      [held('A', 100, 100)],
      [held('A', 1000, 11)],
    );
    expect([net, bought, sold]).toEqual([0, null, null]);
  });
});
