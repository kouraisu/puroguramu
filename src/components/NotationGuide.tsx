import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface NotationGuideProps {
  onBackToWorkspace: () => void;
}

export const NotationGuide: React.FC<NotationGuideProps> = ({ onBackToWorkspace }) => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            共通テスト「情報Ⅰ」プログラム表記ガイド
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            大学入学共通テストで出題される擬似言語のルールと、間違えやすいポイントを整理しています。
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToWorkspace}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          学習画面に戻る
        </button>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          01. 「=」（代入）と「==」（比較）の区別
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          現行の共通テスト「情報Ⅰ」では、Python に近い表記が使われており、
          イコールの数が1つか2つかで意味がまったく異なります。
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left">
                <th className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">記号</th>
                <th className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">意味</th>
                <th className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">使用例</th>
                <th className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">動作のイメージ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-3 px-3 font-mono font-semibold text-blue-700">=</td>
                <td className="py-3 px-3 font-medium text-slate-900">代入（格納・更新）</td>
                <td className="py-3 px-3 font-mono text-slate-800">x = x + 1</td>
                <td className="py-3 px-3 text-slate-600">
                  右辺を計算した結果を、左辺の変数へ入れる（数学の「等しい」ではない）
                </td>
              </tr>
              <tr>
                <td className="py-3 px-3 font-mono font-semibold text-indigo-700">==</td>
                <td className="py-3 px-3 font-medium text-slate-900">比較（等しいか判定）</td>
                <td className="py-3 px-3 font-mono text-slate-800">もし x == 5 ならば:</td>
                <td className="py-3 px-3 text-slate-600">
                  左右の値が等しければ「真」、等しくなければ「偽」になる
                </td>
              </tr>
              <tr>
                <td className="py-3 px-3 font-mono font-semibold text-indigo-700">!=</td>
                <td className="py-3 px-3 font-medium text-slate-900">比較（等しくない）</td>
                <td className="py-3 px-3 font-mono text-slate-800">もし x != 0 ならば:</td>
                <td className="py-3 px-3 text-slate-600">数学の ≠ と同じ意味</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          02. 条件式・論理演算・演算子の書き方
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div className="space-y-2">
            <h3 className="font-semibold text-slate-800">よく使う比較・算術演算子</h3>
            <ul className="space-y-1.5 text-slate-600">
              <li>
                <code className="font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                  a % b
                </code>{' '}
                … a を b で割った余り（偶数判定は <code className="font-mono">i % 2 == 0</code>）
              </li>
              <li>
                <code className="font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                  &gt;=
                </code>{' '}
                /{' '}
                <code className="font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                  &lt;=
                </code>{' '}
                … 以上 / 以下
              </li>
              <li>
                <code className="font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                  and
                </code>{' '}
                /{' '}
                <code className="font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                  or
                </code>{' '}
                /{' '}
                <code className="font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                  not
                </code>{' '}
                … かつ / または / 否定
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-slate-800">配列とブロックのルール</h3>
            <ul className="space-y-1.5 text-slate-600">
              <li>
                <code className="font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                  配列A[0]
                </code>{' '}
                … 先頭要素（この教材では0始まり）
              </li>
              <li>
                <code className="font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                  要素数(配列A)
                </code>{' '}
                … 配列に入っているデータの個数
              </li>
              <li>
                <code className="font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                  : と字下げ
                </code>{' '}
                … 繰り返しや条件分岐の中身は右に4文字分下げて表す
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};
