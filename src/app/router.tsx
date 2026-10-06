import {createBrowserRouter} from 'react-router-dom';
import {App,Landing} from './App';
import {SignInPage} from '../features/auth/SignInPage';
import {AuthCallback} from '../features/auth/AuthCallback';
import {RequireAuthor} from '../features/auth/RequireAuthor';
const pending=<section className="page"><h1>This part is being connected</h1><p>The authoring service is not ready yet. No changes have been saved.</p></section>;
export const router=createBrowserRouter([{element:<App/>,children:[{path:'/',element:<Landing/>},{path:'/sign-in',element:<SignInPage/>},{path:'/auth/callback',element:<AuthCallback/>},{element:<RequireAuthor/>,children:[{path:'/author',element:pending},{path:'/author/tours/:tourId',element:pending},{path:'/author/tours/:tourId/preview',element:pending}]},{path:'/t/:shareId',element:pending},{path:'*',element:<section className="page"><h1>Page not found</h1><p>Check the link and try again.</p></section>}]}]);
