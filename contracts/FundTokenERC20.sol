// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {FundMe} from "./FundMe.sol";

//FundMe
//1.让FundMe的参与者，基于 mapping 来领取相应数量的通证
//2.让FundMe的参与者自由地transfer通证
//3.在使用完成以后，需要burn通证


contract FundTokenERC20 is ERC20{
    FundMe fundMe;
    //调用父合约的构造函数，加上父合约的名字以及传入参数
    constructor(address fundMeAddr) ERC20 ("FundTokenERC20","FT") {
        fundMe = FundMe(fundMeAddr);
    }

    //1.让FundMe的参与者，基于 mapping 来领取相应数量的通证
    function mint(uint256 amountToMint) public {
        //这有一个问题就是fundersToAmount(msg.sender)用的是小括号，而在之前写的都是中括号fundersToAmount[msg.sender]
        //其实是语法问题
        //中括号是在同一个合约内访问mapping，用[]取key对应的value
        //跨合约访问 public mapping本质上是调用了getter方法
        //因为 fundersToAmount 是 public 的，Solidity 会自动生成一个getter函数
        //所以跨合约访问时，本质是调用这个自动生成的函数，必须用小括号()传参
        require(fundMe.fundersToAmount(msg.sender) >= amountToMint,"You cannot mint this many tokens");
        //getter函数
        require(fundMe.getFundSuccess() , "The FundMe is not completed yet");
        //详见ERC20源码
        _mint(msg.sender,amountToMint);
        fundMe.setFunderToAmount(msg.sender,fundMe.fundersToAmount(msg.sender) - amountToMint);
        // 如果全部领取，标记为已领取
        if (fundMe.fundersToAmount(msg.sender) == 0) {
            fundMe.markAsClaimed(msg.sender);
        }
    }

    function claim(uint256 amountToClaim) public {
        //使用通证完成兑换
        require(balanceOf(msg.sender) >= amountToClaim,"You don't have enough tokens");
        require(fundMe.getFundSuccess() , "The FundMe is not completed yet");

        //burn掉通证,详见ERC20源码
        _burn(msg.sender,amountToClaim);
    }

}