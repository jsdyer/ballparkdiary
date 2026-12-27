// IDs use Retrosheet home team, start date (YYYYMMDD), game number.
export const settings = {
  montrealPair:'MON198006150.MON198908230',
  torontoPair:'TOR200907210.TOR201607010',
  seriesYears: [1992, 2025],
  opening: 'TOR199707010',
  pageSize: 8,
  examples: [
    {label: 'Expos debut ’69', id: 'NYN196904080'},
    {label: 'Blue Jays debut ’77', id: 'TOR197704070'},
    {label: 'Expos in October ’81', id: 'MON198110190'},
    {label: 'Toronto wins ’92', id: 'ATL199210240'},
    {label: 'Carter’s walk-off ’93', id: 'TOR199310230'},
    {label: 'Game 7, 2025', id: 'TOR202511010'},
    {label: 'Canada Day ’97', id: 'TOR199707010'},
    {label: 'Jays in Las Vegas', id: 'OAK199604010'},
    {label: 'A tie in Chicago', id: 'CHN199305280'}
  ]
};

export const teamNames = {
  SE1:'Seattle Pilots', WS2:'Washington Senators', WAS:'Washington Nationals',
  MIA:'Miami Marlins', ATH:'Athletics', ANA:'Angels (Anaheim / Los Angeles)', ARI:'Arizona Diamondbacks', ATL:'Atlanta Braves',
  BAL:'Baltimore Orioles', BOS:'Boston Red Sox', CAL:'California Angels',
  CHA:'Chicago White Sox', CHN:'Chicago Cubs', CIN:'Cincinnati Reds',
  CLE:'Cleveland', COL:'Colorado Rockies', DET:'Detroit Tigers', FLO:'Florida Marlins',
  HOU:'Houston Astros', KCA:'Kansas City Royals', LAN:'Los Angeles Dodgers',
  MIL:'Milwaukee Brewers', MIN:'Minnesota Twins', MON:'Montréal Expos',
  NYA:'New York Yankees', NYN:'New York Mets', OAK:'Oakland Athletics',
  PHI:'Philadelphia Phillies', PIT:'Pittsburgh Pirates', SDN:'San Diego Padres',
  SEA:'Seattle Mariners', SFN:'San Francisco Giants', SLN:'St. Louis Cardinals',
  TBA:'Tampa Bay', TEX:'Texas Rangers', TOR:'Toronto Blue Jays'
};
