import {parseArtistAccountRequest,parseArtistWorkspace} from "../artist-account-contract";
const a="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",b="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
test("can prepare a project with no audio, but rejects duplicate tracks and injected privileges",()=>{
 expect(parseArtistAccountRequest({action:"SAVE_RELEASE",title:"Premier album",kind:"ALBUM",trackIds:[]})).not.toBeNull();
 expect(parseArtistAccountRequest({action:"SAVE_RELEASE",title:"Premier album",kind:"ALBUM",trackIds:[a,a.toUpperCase()]})).toBeNull();
 expect(parseArtistAccountRequest({action:"SAVE_RELEASE",title:"Single",kind:"SINGLE",trackIds:[a,b]})).toBeNull();
 expect(parseArtistAccountRequest({action:"READ",role:"ADMIN"})).toBeNull();
});
test("never returns private identifiers or a foreign draft hidden from the workspace",()=>{
 const base={stageName:"Artiste QA",countryCode:"CF",biography:"",drafts:[{id:a,title:"Titre A"}],releases:[]};
 expect(parseArtistWorkspace({...base,phone:"private",userId:"private"})).toEqual(base);
 expect(parseArtistWorkspace({...base,releases:[{id:a,title:"Single",kind:"SINGLE",trackIds:[b]}]})).toBeNull();
});
