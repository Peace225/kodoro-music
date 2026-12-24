import {act,fireEvent,render,screen} from "@testing-library/react";
import {ThemeToggle} from "../ThemeToggle";
import {THEME_KEY,THEME_INIT_SCRIPT,getTheme,setTheme} from "../theme-store";
beforeEach(()=>{
 window.localStorage.clear();
 document.documentElement.dataset.kodoroTheme="dark";
 document.documentElement.classList.remove("light");
 document.documentElement.classList.add("dark");
});
test("the toggle changes theme and saves preference without a reload",()=>{
 render(<ThemeToggle/>);
 fireEvent.click(screen.getByRole("button",{name:"Activer le mode clair"}));
 expect(document.documentElement).toHaveAttribute("data-kodoro-theme","light");
 expect(document.documentElement).not.toHaveClass("dark");
 expect(window.localStorage.getItem(THEME_KEY)).toBe("light");
 expect(screen.getByRole("button",{name:"Activer le mode sombre"})).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Activer le mode sombre"}));
 expect(document.documentElement).toHaveAttribute("data-kodoro-theme","dark");
 expect(window.localStorage.getItem(THEME_KEY)).toBe("dark");
});
test("the static initialization applies the saved preference before hydration",()=>{
 window.localStorage.setItem(THEME_KEY,"light");
 new Function(THEME_INIT_SCRIPT)();
 expect(getTheme()).toBe("light");
 render(<ThemeToggle/>);
 expect(screen.getByRole("button",{name:"Activer le mode sombre"})).toBeInTheDocument();
});
test("unknown persisted values do not override default dark mode",()=>{
 window.localStorage.setItem(THEME_KEY,"invalid");
 new Function(THEME_INIT_SCRIPT)();
 expect(getTheme()).toBe("dark");
});
test("two mounted controls and storage events stay synchronized",()=>{
 render(<><ThemeToggle/><ThemeToggle/></>);
 fireEvent.click(screen.getAllByRole("button",{name:"Activer le mode clair"})[0]!);
 expect(screen.getAllByRole("button",{name:"Activer le mode sombre"})).toHaveLength(2);
 act(()=>window.dispatchEvent(new StorageEvent("storage",{key:THEME_KEY,newValue:"dark"})));
 expect(screen.getAllByRole("button",{name:"Activer le mode clair"})).toHaveLength(2);
});
test("blocked local storage does not prevent theme changes",()=>{
 const spy=jest.spyOn(Storage.prototype,"setItem").mockImplementation(()=>{throw new Error("Storage disabled");});
 try{setTheme("light");expect(getTheme()).toBe("light");}finally{spy.mockRestore();}
});
