// Built-in 9x9 tsumego levels derived from cute-go original problems (MIT), converted to UTF-8.
export interface RawTsumegoLevel { id: string; title: string; sgf: string }
export const TSUMEGO_RAW: RawTsumegoLevel[] = [
  {
    "id": "ts-01",
    "title": "第 1 关",
    "sgf": "(;GM[1]AP[StoneBase:SGFParser.3.0.1]SZ[9]CA[gb2312]HA[0]AB[bg][bf][cg][dg][eh][di]AW[be][cd][cf][df][eg][fg][fh][fi]\r\n\r\n(;W[dh];B[ch];W[bi];B[af];W[ah];B[bh];W[ei]C[正解：白1扑，是唯一要点。])\r\n(;W[bi];B[bh];W[dh];B[ci];W[ei];B[ai]C[参考图：白1先点后扑是错着，黑2顶，好棋，黑活]))"
  },
  {
    "id": "ts-02",
    "title": "第 2 关",
    "sgf": "(;GM[1]AP[StoneBase:SGFParser.3.0.1]SZ[9]CA[gb2312]HA[0]AB[ag][bg][cg][dg][eh][di]AW[af][bf][cf][df][eg][fg][fh][fi]\r\n\r\n(;W[bi];B[bh];W[ai]\r\n(;B[dh];W[ci]C[正解：白1先点是正着]))\r\n(;W[dh];B[ch];W[bi];B[bh];W[ei];B[ai]C[参考图：白1先扑是错着，到黑6抛劫，白失败]))"
  },
  {
    "id": "ts-03",
    "title": "第 3 关",
    "sgf": "(;GM[1]AP[StoneBase:SGFParser.3.0.1]SZ[9]CA[gb2312]HA[0]AB[bg][cg][dg][eh]AW[bf][cf][df][ef][fg][fh][hh][cc]\r\n\r\n(;W[ag]C[正解];B[ah];W[bi];B[ch];W[eg];B[fi];W[di];B[ei];W[ci];B[dh];W[af])\r\n(;W[ag];B[ah];W[bi];B[eg]C[黑4变化];W[di];B[ei];W[ch]C[刀五])\r\n(;W[ag];B[ah];W[bi];B[ch];W[eg];B[fi];W[di];B[ei];W[gi]C[白9错着];B[dh];W[ci];B[af]C[双活，白失败]))"
  },
  {
    "id": "ts-04",
    "title": "第 4 关",
    "sgf": "(;GM[1]AP[StoneBase:SGFParser.3.0.1]SZ[9]CA[gb2312]HA[0]AB[bg][cg][dg][eh][fh]AW[gh][gg][fg][eg][df][cf][bf][cc]\r\n\r\n(;W[fi]C[正解];B[di];W[ag];B[ah];W[bi];B[ci];W[gi];B[bh];W[dh])\r\n(;W[fi];B[dh]C[黑2变化];W[bh]C[白3好];B[ah];W[bi];B[ei];W[ci]C[黑死]))"
  },
  {
    "id": "ts-06",
    "title": "第 6 关",
    "sgf": "(;GM[1]AP[StoneBase:SGFParser.3.0.1]SZ[9]CA[gb2312]HA[0]AB[bh][cg][dg][eg][fh]AW[bf][ce][df][ef][ff][fg][gh][hg]\r\n\r\n(;W[ci];B[eh];W[ah];B[di];W[ch];B[bg];W[ag];B[fi]C[黑活，白失败])\r\n(;W[fi]C[白1打，是正解];B[eh];W[ah];B[ag];W[bg];B[ai];W[ci])\r\n(;W[fi];B[ei];W[eh];B[dh];W[ci])\r\n(;W[fi];B[ci];W[bg];B[ei];W[dh];B[gi];W[hi]))"
  },
  {
    "id": "ts-07",
    "title": "第 7 关",
    "sgf": "(;GM[1]AP[StoneBase:SGFParser.3.0.1]SZ[9]CA[gb2312]HA[0]AB[cg][cf][de][ee][ef][eg][dg][eh][be]AW[ce][bd][cd][dd][ed][fe][gg][gh][bf][bg][ch][dh]C[黑先劫活]\r\n\r\n(;B[bh]C[正解];W[bi];B[ah];W[ci]C[4粘，好];B[di];W[ei];B[fi];W[fh];B[di]C[成劫])\r\n(;B[bh]C[参考图];W[bi];B[ah];W[ci];B[di];W[ei];B[fi];W[ae]C[8提，不好];B[di];W[ag];B[ai];W[ch];B[fh]C[黑净活])\r\n(;B[bh]C[参考图2];W[bi];B[ah];W[ci];B[ei]C[5立，不好];W[ae];B[di];W[ag];B[ai];W[ch]C[黑净死]))"
  },
  {
    "id": "ts-09",
    "title": "第 9 关",
    "sgf": "(;GM[1]AP[StoneBase:SGFParser.3.0.1]SZ[9]CA[gb2312]HA[0]AB[bg][bf][cg][eg][eh]AW[be][cd][cf][df][ef][fg][fh][ig]\r\n\r\n(;W[dg]C[错着];B[dh];W[ei];B[ci];W[ah];B[bh];W[fi];B[ag];W[di];B[ai])\r\n(;W[dg];B[dh];W[af];B[bh];W[bi];B[ci];W[ah])\r\n(;W[ei]C[正解];B[dh];W[af];B[bh];W[ci];B[di];W[ag];B[ah];W[bi]))"
  },
  {
    "id": "ts-10",
    "title": "第 10 关",
    "sgf": "(;GM[1]AP[StoneBase:SGFParser.3.0.1]SZ[9]CA[gb2312]HA[0]AB[bg][bf][cg][dg][eg][dh][ei]AW[be][cd][cf][df][ef][fg][fh][eh][ff]\r\n\r\n(;W[bh]C[错着];B[ah];W[bi];B[af])\r\n(;W[af]C[正解];B[bi];W[ah];B[ag];W[bh];B[di];W[ch])\r\n(;W[af]C[正解];B[bh];W[ci];B[di];W[ag];B[ah];W[bi])\r\n(;W[ah]C[错着];B[bh];W[ci];B[di]))"
  }
];
