import { describe, expect, it } from 'vitest';
import { parseCSV } from '../../src/components/Tools.jsx';

describe('batch CSV import', () => {
  it('reads BOM/CRLF files with case-insensitive headers in any order', () => {
    expect(parseCSV('\uFEFFColor,Label,DATA\r\n#4f46e5,示例,https://example.com\r\n')).toEqual([
      { data: 'https://example.com', label: '示例', color: '#4f46e5' },
    ]);
  });

  it('keeps quoted commas and multiline data in one QR record', () => {
    expect(parseCSV('data,label\n"第一行,内容\n第二行",多行文本\nhttps://example.com,网址')).toEqual([
      { data: '第一行,内容\n第二行', label: '多行文本', color: null },
      { data: 'https://example.com', label: '网址', color: null },
    ]);
  });

  it('unescapes doubled quotes inside quoted fields', () => {
    expect(parseCSV('data,label\n"他说：""你好""","带 ""引号"" 的标签"')).toEqual([
      { data: '他说："你好"', label: '带 "引号" 的标签', color: null },
    ]);
  });

  it('imports headerless files without dropping their first row', () => {
    expect(parseCSV('https://first.example\n\nhttps://second.example')).toEqual([
      { data: 'https://first.example', label: 'qr-001', color: null },
      { data: 'https://second.example', label: 'qr-002', color: null },
    ]);
  });

  it('defaults optional labels and rejects non-hex per-row colors', () => {
    expect(parseCSV('data,label,color\nhello,,red\nworld,,#AbC123')).toEqual([
      { data: 'hello', label: 'qr-001', color: null },
      { data: 'world', label: 'qr-002', color: '#AbC123' },
    ]);
  });

  it('ignores rows with no content while preserving valid following records', () => {
    expect(parseCSV('data,label\n,空内容\n"",也是空内容\n  hello  , 有效内容 ')).toEqual([
      { data: 'hello', label: '有效内容', color: null },
    ]);
  });

  it('returns no records for empty files or headers without data rows', () => {
    for (const source of ['', '\uFEFF\r\n , \r\n', 'data,label,color\r\n']) {
      expect(parseCSV(source)).toEqual([]);
    }
  });

  it('reports unterminated quoted fields instead of silently corrupting content', () => {
    expect(() => parseCSV('data,label\n"没有结束的内容,标签')).toThrow('未闭合的引号');
  });
});
