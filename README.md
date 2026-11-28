# Wanderlines · 나에게 보내는 여행 엽서

잊어버리기 전에, 여행지에서 나에게 보내는 엽서 한 장.
지구본 위 도시를 골라 사진·기분(별점)·그날 환율을 남기고, 나중에 다시 꺼내 보는 여행 기록 웹앱입니다.

- 사이트: https://yubinny01.github.io/wanderlines/
- 기록은 각자의 브라우저(IndexedDB)에만 저장되고, 서버로 보내지 않습니다.

## 폴더 구조

```
index.html        첫 화면 뼈대
css/app.css       디자인 + 글꼴 선언
js/vendor.js      d3-geo, topojson-client
js/app.js         앱 코드
data/world.json   나라 모양·이름·통화·국화 (처음에 불러옴)
data/korea.json   한국 시·군, 해안선 (처음에 불러옴)
data/cities.json  해외 도시 목록 (첫 화면 뒤에 불러옴)
data/kr-lines.json 한국 시·군·시도 경계선 (확대했을 때)
data/adm1.json    세계 주·도 경계선 (확대했을 때)
data/adm2.json    세계 시군구급 경계선 (더 확대했을 때)
fonts/            웹폰트 (woff2)
```

## 성능을 위해 한 일

- 한 파일(4.6MB)이던 것을 나눠, 첫 화면에는 약 0.75MB만 받음
- 행정구역 경계선은 그 배율까지 확대했을 때 처음 받음 (지연 로딩)
- 지구본을 돌리는 동안에는 가벼운 나라 모양을 쓰고, 화면 밖은 그리지 않음
- 올린 사진은 1000px로 줄여 저장하고, 지구본·사진첩에는 360px 썸네일 사용
- 환율 API 연결에 실패하면 안내와 "다시 시도" 버튼 표시
- '편지목록' 버튼: 다녀온 나라를 최근 순 글자 목록으로도 확인 (색만으로 구분하지 않기)

## 데이터 출처

| 데이터 | 출처 | 라이선스 |
|---|---|---|
| 나라 모양 | Natural Earth 1:110m (world-atlas) | 퍼블릭 도메인 |
| 세계 주·도 경계 | Natural Earth 1:10m Admin 1 | 퍼블릭 도메인 |
| 세계 시군구급 경계 | geoBoundaries CGAZ ADM2 | CC BY 4.0 |
| 한국 시·군 경계 | 통계청 SGIS 원자료, vuski/admdongkor 가공본 | 공공누리 1유형 / CC BY |
| 나라 이름·통화 | mledoze/countries | ODbL |
| 도시 | GeoNames (all-the-cities) | CC BY 4.0 |
| 환율 | Frankfurter (유럽중앙은행 기준환율) | — |
| 글꼴 | Pretendard, Anton, Space Mono, Syne, Cormorant Garamond | SIL OFL 1.1 |
| 코드 | d3-geo, d3-array, topojson-client | ISC |
